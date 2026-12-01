# MARKTIVO

**MARKTIVO** ist eine kostenlose 2D-Pixelart-Supermarkt-Unternehmenssimulation für den Browser.

> Dein Markt. Deine Geschichte.

## Aktueller Stand

Version **0.1.0 – erster Technik-Prototyp**.

Enthalten:
- Phaser-3-Spielszene mit einer kleinen Top-Down-Ladenfläche
- Bewegung mit WASD oder Pfeiltasten
- Kamera folgt dem Spieler; Mausrad steuert den Zoom
- Retro-Hauptmenü, Einstellungen und Pause-Menü
- Unteres HUD als Platzhalter
- Deutsch und Englisch als UI-Sprachen
- Drei auswählbare Schwierigkeitsgrade (die Wirtschaftsregeln folgen später)
- Cloudflare Workers Static Assets-Konfiguration

Noch nicht enthalten: Waren, Kunden, Mitarbeiter, Bausystem, Wirtschaftssimulation, Speichern und Online-Multiplayer. Diese Systeme werden in späteren Entwicklungsphasen ergänzt.

## Lokal starten

Die Website kann mit einem beliebigen lokalen statischen Webserver getestet werden. Mit Node.js ist zum Beispiel möglich:

```bash
npx wrangler dev
```

Danach die von Wrangler angezeigte lokale Adresse im Browser öffnen.

## Cloudflare bereitstellen

1. Repository mit deinem Cloudflare-Konto verbinden oder lokal klonen.
2. Wrangler installieren bzw. über `npx` verwenden.
3. Im Projektordner ausführen:

```bash
npx wrangler deploy --config wrangler.jsonc --keep-vars
```

Die statischen Dateien liegen in `public/`; die Worker-Konfiguration verwendet diese als Workers Static Assets. API-Aufrufe unter `/api/*` werden zuerst an `worker.js` geleitet.

## Steuerung

- **WASD / Pfeiltasten:** Spieler bewegen
- **Mausrad:** Kamera-Zoom
- **ESC:** Pause-Menü

## Technologie

- HTML, CSS und JavaScript
- Phaser 3.90
- Cloudflare Workers Static Assets
- GitHub für Quellcode und Versionsverwaltung

## Geplante Entwicklung

1. Spielgrundlage, Kamera und Benutzeroberfläche
2. Tilemap, Gebäude und Bausystem
3. Regale, Kassen und Einrichtung
4. Produkte, Lager und Lieferanten
5. Kunden und Mitarbeiter
6. Kassensystem und Finanzen
7. Tagesablauf, Öffnungszeiten und Beleuchtung
8. Mehrsprachigkeit und Einstellungen ausbauen
9. Speichern und Online-Koop für bis zu vier Spieler
10. Testphase und kostenlose Veröffentlichung

## Lizenz

Noch nicht festgelegt. Vor einer öffentlichen Veröffentlichung wird eine passende Open-Source- bzw. Spiel-Lizenz ausgewählt.
