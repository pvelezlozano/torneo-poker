# Torneo anual invernal de poker

Invitación interactiva del torneo: https://pvelezlozano.github.io/torneo-poker/

- Toca tu nombre para sentarte y jugar Texas Hold'em contra los otros ocho.
- "Simular el torneo" juega uno completo al azar y lo muestra en una barra de timelapse.

Todo corre en el navegador: no hay servidor, no se guarda nada y las fichas no son dinero.

Los datos (horario, entrada, jugadores, colores y fotos) están en `js/torneo.js`.

```bash
python3 -m http.server 8765   # ver en local
npm test                      # probar el motor
```
