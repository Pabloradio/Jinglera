# Jinglera

Disparador de jingles para radio pensado para pantalla táctil: paneles de casillas que suenan al tocarlas, con muy poca latencia, una Biblioteca para los audios que no están en ningún panel y sincronización con Google Drive o con una carpeta del ordenador.

Es una sola página web sin dependencias externas: funciona sin conexión, en cualquier navegador moderno (Edge o Chrome para trabajar con carpetas del disco).

## Usarla

- **En la web:** abre `index.html` publicado con GitHub Pages.
- **En local:** descarga `index.html` y ábrelo con doble clic.

## Estructura

| Ruta | Qué es |
|---|---|
| `index.html` | La app lista para usar (la que sirve GitHub Pages). Se genera con `tools/build.py`. |
| `src/Jinglera.artifact.html` | Código fuente de la app, en el formato de artefacto de Claude. **Los cambios se hacen aquí.** |
| `i18n/` | Textos traducibles: `keys.json` (originales en español) y un `.txt` por idioma, con una línea por texto en el mismo orden. |
| `tools/` | `merge_i18n.py` inserta las traducciones en el código; `build.py` genera `index.html`. |

## Flujo de trabajo

```
python3 i18n/check.py en pt fr it de ca gl eu   # valida las traducciones
python3 tools/merge_i18n.py                      # las mete en src/
python3 tools/build.py                           # genera index.html
```

## Idiomas

Español (original), inglés, portugués, francés, italiano, alemán, catalán (también para el valenciano), gallego y euskera. La app usa el idioma del sistema y, si no lo tiene, el inglés; se puede cambiar en Ajustes → Pantalla → Idioma. Las traducciones no se han revisado todavía por hablantes nativos.

## Créditos

Codificación MP3 con LAME ([lamejs](https://github.com/zhuker/lamejs) 1.2.1, licencia LGPL-3.0, [lame.sourceforge.net](https://lame.sourceforge.net)), incluido sin modificar como bloque independiente dentro del HTML.
