import type { Auth, User } from "firebase/auth";
import { ROLES } from "../constants/roles";
import type { UserData } from "../types/auth";

export const AUTH_LOCAL_STORAGE_KEY = "msp_auth_local_email";

export interface UsuarioAuthLocal {
  readonly uid: string;
  readonly email: string;
  readonly getIdToken: () => Promise<string>;
}

export interface AuthLocalController {
  readonly auth: Auth;
  iniciarSesion(email: string): UsuarioAuthLocal;
  cerrarSesion(): void;
  restaurarSesion(): UsuarioAuthLocal | null;
}

const CORREO_LOCAL_RE = /^[^\s:@]+@[^\s:@]+$/;

function esCorreoLocalValido(email: string): boolean {
  return CORREO_LOCAL_RE.test(email.trim());
}

/** Deriva `dev-<slug>` igual que `scripts/dev/usuarios-prueba-local.sh` de msp-api. */
export function derivarUidLocal(email: string): string {
  const correo = email.trim().toLowerCase();
  const arroba = correo.indexOf("@");
  const parteLocal = arroba >= 0 ? correo.slice(0, arroba) : correo;
  const slug = parteLocal.replace(/[^a-z0-9]/g, "-");
  return `dev-${slug}`;
}

/** Construye la identidad local compatible con `dev:<uid>:<email>` de msp-api. */
export function crearUsuarioLocal(email: string): UsuarioAuthLocal {
  const correo = email.trim().toLowerCase();
  const uid = derivarUidLocal(correo);
  return {
    uid,
    email: correo,
    getIdToken: async () => `dev:${uid}:${correo}`,
  };
}

/** Construye el perfil `SUPER_ADMIN` para que el menú completo sea visible en local. */
export function crearUserDataLocal(usuario: UsuarioAuthLocal): UserData {
  return {
    ID: usuario.uid,
    EMAIL: usuario.email,
    NOMBRE: usuario.email,
    ROL: ROLES.SUPER_ADMIN,
    isActive: true,
    DEVICE_PROTECTION_ENABLED: false,
  };
}

function leerCorreoGuardado(): string | null {
  try {
    return typeof sessionStorage !== "undefined"
      ? sessionStorage.getItem(AUTH_LOCAL_STORAGE_KEY)
      : null;
  } catch {
    return null;
  }
}

function guardarCorreo(correo: string): void {
  try {
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem(AUTH_LOCAL_STORAGE_KEY, correo);
    }
  } catch {
    // Ignorar si sessionStorage no está disponible en el entorno.
  }
}

function limpiarCorreoGuardado(): void {
  try {
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.removeItem(AUTH_LOCAL_STORAGE_KEY);
    }
  } catch {
    // Ignorar si sessionStorage no está disponible en el entorno.
  }
}

function validarCorreoLocal(email: string): string {
  const correo = email.trim().toLowerCase();
  if (!esCorreoLocalValido(correo)) {
    throw new Error("Ingresa un correo electrónico válido");
  }
  return correo;
}

/** Crea el controlador de sesión local sin inicializar Firebase. */
export function crearAuthLocal(): AuthLocalController {
  const guardado = leerCorreoGuardado();
  let usuarioActual: UsuarioAuthLocal | null =
    guardado && esCorreoLocalValido(guardado)
      ? crearUsuarioLocal(guardado)
      : null;

  const authStub = {
    get currentUser(): User | null {
      return usuarioActual as unknown as User | null;
    },
    authStateReady: () => Promise.resolve(),
  } as unknown as Auth;

  return {
    auth: authStub,
    iniciarSesion(email: string): UsuarioAuthLocal {
      const correo = validarCorreoLocal(email);
      usuarioActual = crearUsuarioLocal(correo);
      guardarCorreo(correo);
      return usuarioActual;
    },
    cerrarSesion(): void {
      usuarioActual = null;
      limpiarCorreoGuardado();
    },
    restaurarSesion(): UsuarioAuthLocal | null {
      const correo = leerCorreoGuardado();
      usuarioActual =
        correo && esCorreoLocalValido(correo)
          ? crearUsuarioLocal(correo)
          : null;
      return usuarioActual;
    },
  };
}

let instanciaLocal: AuthLocalController | null = null;

/** Devuelve el singleton del controlador de auth local sin inicializar nada al importar. */
export function obtenerAuthLocal(): AuthLocalController {
  if (!instanciaLocal) {
    instanciaLocal = crearAuthLocal();
  }
  return instanciaLocal;
}
