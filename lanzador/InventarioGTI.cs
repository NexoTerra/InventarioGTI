// Lanzador de InventarioGTI para Windows.
// Abre la aplicación en una ventana propia de Edge o Chrome (modo --app, perfil aparte),
// sin barra de direcciones ni pestañas. La URL se configura en InventarioGTI.ini junto al .exe.
// Compilar: powershell -File lanzador/compilar.ps1  (usa el csc.exe que trae Windows; C# 5).
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("InventarioGTI")]
[assembly: AssemblyDescription("Lanzador de InventarioGTI - Geotech Ingenieria")]
[assembly: AssemblyCompany("Geotech Ingenieria")]
[assembly: AssemblyProduct("InventarioGTI")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

static class Lanzador
{
    const string UrlPorDefecto = "https://inventario.nexoterra.co";
    const string Titulo = "InventarioGTI";

    [STAThread]
    static int Main()
    {
        try
        {
            Dictionary<string, string> ini = LeerIni(Path.Combine(CarpetaExe(), "InventarioGTI.ini"));
            string url = Valor(ini, "url", UrlPorDefecto).Trim();
            string preferido = Valor(ini, "navegador", "auto").Trim().ToLowerInvariant();

            Uri uri;
            if (!Uri.TryCreate(url, UriKind.Absolute, out uri) || (uri.Scheme != "https" && uri.Scheme != "http"))
            {
                Error("La URL configurada en InventarioGTI.ini no es valida:\n" + url);
                return 1;
            }

            string navegador = BuscarNavegador(preferido);
            if (navegador == null)
            {
                // Sin Edge ni Chrome: se abre en el navegador predeterminado.
                Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true });
                return 0;
            }

            string nombre = Path.GetFileNameWithoutExtension(navegador).ToLowerInvariant();
            string perfil = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "InventarioGTI", "perfil-" + nombre);
            Directory.CreateDirectory(perfil);

            string argumentos = string.Join(" ", new string[] {
                "--app=" + Comillas(uri.AbsoluteUri),
                "--user-data-dir=" + Comillas(perfil),
                "--no-first-run",
                "--no-default-browser-check",
                "--disable-features=TranslateUI",
            });
            Process.Start(new ProcessStartInfo(navegador, argumentos) { UseShellExecute = false });
            return 0;
        }
        catch (Exception ex)
        {
            Error("No se pudo abrir InventarioGTI.\n\n" + ex.Message);
            return 1;
        }
    }

    static string CarpetaExe()
    {
        return Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location);
    }

    /// <summary>Lee pares clave=valor; ignora secciones [..] y comentarios ; o #.</summary>
    static Dictionary<string, string> LeerIni(string ruta)
    {
        Dictionary<string, string> datos = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        if (!File.Exists(ruta)) return datos;
        foreach (string crudo in File.ReadAllLines(ruta))
        {
            string linea = crudo.Trim();
            if (linea.Length == 0 || linea[0] == ';' || linea[0] == '#' || linea[0] == '[') continue;
            int igual = linea.IndexOf('=');
            if (igual <= 0) continue;
            datos[linea.Substring(0, igual).Trim()] = linea.Substring(igual + 1).Trim().Trim('"');
        }
        return datos;
    }

    static string Valor(Dictionary<string, string> ini, string clave, string porDefecto)
    {
        string v;
        return ini.TryGetValue(clave, out v) && v.Length > 0 ? v : porDefecto;
    }

    static string BuscarNavegador(string preferido)
    {
        string edge = Buscar("msedge.exe", new string[] {
            @"%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe",
            @"%ProgramFiles%\Microsoft\Edge\Application\msedge.exe",
            @"%LOCALAPPDATA%\Microsoft\Edge\Application\msedge.exe",
        });
        string chrome = Buscar("chrome.exe", new string[] {
            @"%ProgramFiles%\Google\Chrome\Application\chrome.exe",
            @"%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe",
            @"%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe",
        });
        if (preferido == "chrome") return chrome ?? edge;
        return edge ?? chrome; // "auto" y "edge": Edge viene con Windows.
    }

    static string Buscar(string exe, string[] rutas)
    {
        foreach (string r in rutas)
        {
            string p = Environment.ExpandEnvironmentVariables(r);
            if (File.Exists(p)) return p;
        }
        foreach (RegistryKey raiz in new RegistryKey[] { Registry.CurrentUser, Registry.LocalMachine })
        {
            using (RegistryKey k = raiz.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\App Paths\" + exe))
            {
                if (k == null) continue;
                string p = k.GetValue(null) as string;
                if (!string.IsNullOrEmpty(p) && File.Exists(p.Trim('"'))) return p.Trim('"');
            }
        }
        return null;
    }

    static string Comillas(string s)
    {
        return "\"" + s.Replace("\"", "") + "\"";
    }

    static void Error(string mensaje)
    {
        MessageBox.Show(mensaje, Titulo, MessageBoxButtons.OK, MessageBoxIcon.Error);
    }
}
