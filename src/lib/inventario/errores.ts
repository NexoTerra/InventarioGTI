export type CodigoError =
  | "REGLA_DE_ORO"
  | "LINEA_NO_HABILITADA"
  | "STOCK_INSUFICIENTE"
  | "ITEM_NO_DISPONIBLE"
  | "SIN_PERMISO"
  | "DATOS_INVALIDOS"
  | "LINK_INVALIDO";

/** Error de negocio con mensaje entendible para el usuario. */
export class ErrorNegocio extends Error {
  constructor(
    public readonly codigo: CodigoError,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorNegocio";
  }
}

/** Traduce las excepciones lanzadas por los triggers de la base de datos. */
export function traducirErrorDB(e: unknown): unknown {
  const msg = e instanceof Error ? e.message : String(e);
  for (const codigo of ["REGLA_DE_ORO", "LINEA_NO_HABILITADA"] as const) {
    const m = msg.match(new RegExp(`${codigo}: ([^\\n"]+)`));
    if (m) return new ErrorNegocio(codigo, m[1].trim());
  }
  if (msg.includes("saldo_no_negativo")) {
    return new ErrorNegocio("STOCK_INSUFICIENTE", "La operación dejaría una existencia negativa");
  }
  return e;
}
