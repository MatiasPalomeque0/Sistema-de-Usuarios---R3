# Arquitectura

## Responsabilidades

- Presentación: componentes y páginas.
- Estado: hooks, contextos o estado local según la complejidad.
- Dominio: validadores y utilidades puras.
- Persistencia/comunicación: localStorage o servicios HTTP/SQL según corresponda.

La separación evita que una vista modifique directamente la persistencia. Los contratos existentes no se traducen porque forman parte de imports, rutas, claves o API.

## Flujo

flowchart: Vista -> Estado -> Dominio -> Persistencia -> Estado -> Vista.

