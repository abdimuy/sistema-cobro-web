import type {
  GarantiaAbierta,
  IdentidadComando,
  SolicitudAbrirGarantia,
  SolicitudAgregarArticulo,
  SolicitudAvanzarArticulo,
  SolicitudComandoArticulo,
  SolicitudComandoFolio,
} from "../../domain/comandos";
import type { CatalogosGarantias } from "../../domain/catalogos";
import type { AxiosInstance } from "axios";
import type {
  GarantiasPort,
  PaginaSolicitada,
} from "../../application/ports/GarantiasPort";
import type {
  ContadoresGarantias,
  DetalleGarantia,
  FiltrosContadoresGarantias,
  FiltrosGarantias,
  PaginaGarantias,
  VentasDeClienteGarantia,
} from "../../domain/garantia";
import type {
  CatalogosGarantiasDTO,
  ContadoresGarantiasResponseDTO,
  ListarGarantiasResponseDTO,
  ObtenerGarantiaResponseDTO,
  UsuarioActualDTO,
  VentasDeClienteResponseDTO,
} from "./dtos";
import {
  mapCatalogosGarantias,
  mapContadoresGarantias,
  mapDetalleGarantia,
  mapGarantiaAbierta,
  mapPaginaGarantias,
  mapPermisosUsuario,
  mapVentasDeCliente,
} from "../mappers/dtoADominio";
import {
  apperrorToDomainError,
  normalizarErrorBlob,
} from "../mappers/errorMapper";

function segmento(id: string): string {
  return encodeURIComponent(id);
}

export class HttpGarantiasAdapter implements GarantiasPort {
  constructor(private readonly client: AxiosInstance) {}

  async abrirGarantia(
    solicitud: SolicitudAbrirGarantia,
    identidad: IdentidadComando,
    signal?: AbortSignal,
  ): Promise<GarantiaAbierta> {
    let data: unknown;
    try {
      ({ data } = await this.client.post<unknown>(
        "/garantias",
        {
          ...solicitud,
          device_created_at: identidad.deviceCreatedAt,
        },
        {
          headers: {
            "Idempotency-Key": identidad.claveIdempotencia,
          },
          signal,
        },
      ));
    } catch (e) {
      throw apperrorToDomainError(e);
    }
    return mapGarantiaAbierta(data);
  }

  async agregarArticulo(
    garantiaId: string,
    solicitud: SolicitudAgregarArticulo,
    identidad: IdentidadComando,
    signal?: AbortSignal,
  ): Promise<unknown> {
    try {
      const { data } = await this.client.post(
        `/garantias/${segmento(garantiaId)}/articulos`,
        {
          ...solicitud,
          device_created_at: identidad.deviceCreatedAt,
        },
        {
          headers: {
            "Idempotency-Key": identidad.claveIdempotencia,
          },
          signal,
        },
      );
      return data;
    } catch (e) {
      throw apperrorToDomainError(e);
    }
  }

  async avanzarArticulo(
    garantiaId: string,
    articuloId: string,
    solicitud: SolicitudAvanzarArticulo,
    identidad: IdentidadComando,
    signal?: AbortSignal,
  ): Promise<unknown> {
    try {
      const { data } = await this.client.post(
        `/garantias/${segmento(garantiaId)}/articulos/${segmento(articuloId)}/avanzar`,
        {
          ...solicitud,
          device_created_at: identidad.deviceCreatedAt,
        },
        {
          headers: {
            "Idempotency-Key": identidad.claveIdempotencia,
          },
          signal,
        },
      );
      return data;
    } catch (e) {
      throw apperrorToDomainError(e);
    }
  }

  async obtenerCatalogos(signal?: AbortSignal): Promise<CatalogosGarantias> {
    try {
      const { data } = await this.client.get<CatalogosGarantiasDTO>(
        "/garantias/catalogos",
        { signal },
      );
      return mapCatalogosGarantias(data);
    } catch (e) {
      throw apperrorToDomainError(e);
    }
  }

  async obtenerPermisos(signal?: AbortSignal): Promise<readonly string[]> {
    try {
      const { data } = await this.client.get<UsuarioActualDTO>("/me", {
        signal,
      });
      return mapPermisosUsuario(data);
    } catch (e) {
      throw apperrorToDomainError(e);
    }
  }

  async ejecutarComandoArticulo(
    garantiaId: string,
    articuloId: string,
    comando: SolicitudComandoArticulo,
    identidad: IdentidadComando,
    signal?: AbortSignal,
  ): Promise<unknown> {
    const { tipo, ...datos } = comando;

    const ruta =
      `/garantias/${segmento(garantiaId)}` +
      `/articulos/${segmento(articuloId)}/${tipo}`;

    try {
      const { data } = await this.client.post<unknown>(
        ruta,
        {
          ...datos,
          device_created_at: identidad.deviceCreatedAt,
        },
        {
          headers: {
            "Idempotency-Key": identidad.claveIdempotencia,
          },
          signal,
        },
      );

      return data;
    } catch (e) {
      throw apperrorToDomainError(e);
    }
  }

  async ejecutarComandoFolio(
    garantiaId: string,
    comando: SolicitudComandoFolio,
    identidad: IdentidadComando,
    signal?: AbortSignal,
  ): Promise<unknown> {
    const { tipo, ...datos } = comando;
    const ruta = `/garantias/${segmento(garantiaId)}/${tipo}`;

    try {
      const { data } = await this.client.post<unknown>(
        ruta,
        {
          ...datos,
          device_created_at: identidad.deviceCreatedAt,
        },
        {
          headers: {
            "Idempotency-Key": identidad.claveIdempotencia,
          },
          signal,
        },
      );

      return data;
    } catch (e) {
      throw apperrorToDomainError(e);
    }
  }

  async listar(
    filtros: FiltrosGarantias,
    pagina: PaginaSolicitada,
    signal?: AbortSignal,
  ): Promise<PaginaGarantias> {
    try {
      const { vista, q, mios, ...restoFiltros } = filtros;
      const busquedaLimpia = q?.trim();
      const { data } = await this.client.get<ListarGarantiasResponseDTO>(
        "/garantias",
        {
          params: {
            ...restoFiltros,
            ...(vista && vista !== "todas" ? { vista } : {}),
            ...(busquedaLimpia ? { q: busquedaLimpia } : {}),
            ...(mios !== undefined ? { mios } : {}),
            limit: pagina.limit,
            ...(pagina.cursor ? { cursor: pagina.cursor } : {}),
          },
          signal,
        },
      );

      return mapPaginaGarantias(data);
    } catch (e) {
      throw apperrorToDomainError(e);
    }
  }

  async obtenerContadores(
    filtros: FiltrosContadoresGarantias = {},
    signal?: AbortSignal,
  ): Promise<ContadoresGarantias> {
    try {
      const { q, mios, ...restoFiltros } = filtros;
      const busquedaLimpia = q?.trim();
      const { data } = await this.client.get<ContadoresGarantiasResponseDTO>(
        "/garantias/contadores",
        {
          params: {
            ...restoFiltros,
            ...(busquedaLimpia ? { q: busquedaLimpia } : {}),
            ...(mios !== undefined ? { mios } : {}),
          },
          signal,
        },
      );

      return mapContadoresGarantias(data);
    } catch (e) {
      throw apperrorToDomainError(e);
    }
  }

  async obtener(
    id: string,
    signal?: AbortSignal,
  ): Promise<DetalleGarantia> {
    try {
      const { data } = await this.client.get<ObtenerGarantiaResponseDTO>(
        `/garantias/${segmento(id)}`,
        { signal },
      );

      return mapDetalleGarantia(data);
    } catch (e) {
      throw apperrorToDomainError(e);
    }
  }

  async listarVentasCliente(
    clienteId: number,
    opciones: { readonly folio?: string } = {},
    signal?: AbortSignal,
  ): Promise<VentasDeClienteGarantia> {
    const folio = opciones.folio?.trim();
    const consulta = folio ? `?folio=${encodeURIComponent(folio)}` : "";
    try {
      const { data } = await this.client.get<VentasDeClienteResponseDTO>(
        `/garantias/clientes/${segmento(String(clienteId))}/ventas${consulta}`,
        { signal },
      );
      return mapVentasDeCliente(data);
    } catch (e) {
      throw apperrorToDomainError(e);
    }
  }

  async descargarImagen(
    garantiaId: string,
    eventoId: string,
    imagenId: string,
    signal?: AbortSignal,
  ): Promise<Blob> {
    const ruta =
      `/garantias/${segmento(garantiaId)}` +
      `/eventos/${segmento(eventoId)}` +
      `/imagenes/${segmento(imagenId)}`;

    try {
      const { data } = await this.client.get<Blob>(ruta, {
        responseType: "blob",
        signal,
      });

      return data;
    } catch (e) {
      throw apperrorToDomainError(await normalizarErrorBlob(e));
    }
  }
}
