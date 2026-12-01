# MARKTIVO

**MARKTIVO** ist eine kostenlose 2D-Pixelart-Supermarkt-Unternehmenssimulation für den Browser.

> Dein Markt. Deine Geschichte.

## Entwicklungsstand

Aktueller Stand: **früher spielbarer Prototyp**. Die grundlegende Spielschleife und erste Managementfunktionen sind vorhanden; das Spiel ist noch nicht fertig.

### Bereits eingebaut
- Phaser-3-Top-Down-Spielwelt mit Rasterboden, Ladenwänden und Außenbereich
- Spielerbewegung mit WASD/Pfeiltasten und Kamera-Zoom
- Retro-Hauptmenü, Einstellungen und Pause
- Managementleiste mit Kontostand, Tag, Uhrzeit und Kundenanzeige
- Einrichtung auswählen und im Laden platzieren; Einrichtung wieder verkaufen
- Produktübersicht mit Einkaufspreisen, Verkaufspreisen und Lagerbeständen
- Bestellungen, Personal einstellen und tägliche Gehaltskosten
- Umsatz-/Finanzübersicht, Kreditfunktion und Tageswechsel
- Spielstand lokal im Browser speichern
- Benutzerkonten mit Registrierung und Anmeldung
- Passwortschutz mit PBKDF2 und sichere HttpOnly-Sitzungscookies
- Persönliche Online-Spielstände mit automatischer Synchronisierung
- Online-Spielstand separat löschen, ohne das Konto zu löschen
- Deutsch und Englisch als Menüsprachen

### Noch in Entwicklung
- Richtige Regalfächer und Produktdarstellung auf Regalen
- Kunden als sichtbare Figuren mit Einkaufswegen, Warenkörben und Kassenwarteschlangen
- Vollständige Lieferanten- und Warenannahme
- Mitarbeiter-KI mit Aufgaben und Laufwegen
- Kassen-Minispiel, Bargeld und Kartenzahlung
- Raum-Bausystem, Türen, Lager und weitere Räume
- Balancing, Animationen, Sound und umfangreiche Tests
- Online-Koop für bis zu vier Spieler

## Steuerung
- **WASD / Pfeiltasten:** bewegen
- **Mausrad:** Kamera-Zoom
- **B:** Verwaltungs-/Baubereich
- **E:** Interaktion
- **ESC:** Pause-Menü

## Technologie
- HTML, CSS und JavaScript
- Phaser 3.90
- Cloudflare Workers Static Assets
- GitHub

## Lokal testen
Das Repository mit einem lokalen statischen Server starten oder über Cloudflare Workers bereitstellen. Für den Phaser-CDN-Aufruf ist eine Internetverbindung erforderlich.

## Veröffentlichung
MARKTIVO soll zunächst kostenlos spielbar sein.

## Konten und Online-Spielstände einrichten

Die Kontofunktionen verwenden **Cloudflare D1**. Vor der ersten Anmeldung muss einmalig eine D1-Datenbank angelegt und als Worker-Binding mit dem Variablennamen `DB` verbunden werden.

1. In Cloudflare unter **Workers & Pages → D1 SQL Database** eine Datenbank mit dem Namen `marktivo-db` erstellen.
2. Die Datenbank-ID kopieren.
3. Im Projekt in `wrangler.jsonc` diese Bindung ergänzen (die ID durch die echte Datenbank-ID ersetzen):

```jsonc
"d1_databases": [
  {
    "binding": "DB",
    "database_name": "marktivo-db",
    "database_id": "HIER_DIE_ECHTE_DATABASE_ID_EINTRAGEN",
    "migrations_dir": "migrations"
  }
]
```

4. Die Tabellen einmalig in der neuen Datenbank anlegen, indem du den Inhalt von `migrations/0001_accounts_and_saves.sql` im D1-SQL-Editor ausführst.
5. Anschließend wie gewohnt mit `npx wrangler deploy --config wrangler.jsonc --keep-vars` veröffentlichen.

Konten benötigen nur einen Benutzernamen und ein Passwort; eine E-Mail-Adresse wird nicht abgefragt. Benutzernamen sind 3–20 Zeichen lang und dürfen Buchstaben, Zahlen und Unterstriche enthalten. Passwörter müssen mindestens 10 Zeichen lang sein. Jeder Spielstand ist dem angemeldeten Konto zugeordnet. Das Löschen des Spielstands löscht nicht das Konto.

**Wichtig:** Ohne die D1-Datenbank und das `DB`-Binding antwortet die Kontoschnittstelle mit „Datenbank nicht eingerichtet“. Die bisherige lokale Speicherung bleibt davon unabhängig erhalten.
