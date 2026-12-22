# fort.schritt

[Web-App öffnen](https://fortschritt.endruuu.chatgpt.site/)

Installierbare deutschsprachige Karte für Gehstrecken. Die Web-App nutzt Vinext mit einem Cloudflare-Worker, D1 und einer lokalen Offline-Ansicht. JavaScript und CSS liegen unter public. Für den Android-Helfer sind der Quelltext und ein Build-Skript unter android enthalten.

## Entwicklung

Mit Node 24 und npm ci installieren. Mit npm run build bauen. Die Migration in drizzle vor dem lokalen Start mit der in diesem Projekt enthaltenen Wrangler-Konfiguration einspielen. Der Befehl für den Regressionstest lautet node --test tests/*.mjs. Bei einer Änderung der Offline-Ressourcen die Version in public/sw.js aktualisieren.

## App teilen

Das Teilen-Symbol neben den Einstellungen sendet ausschließlich den öffentlichen App-Link. Ohne System-Teilen kann der Link im Dialog kopiert werden. Geräte- und Challenge-Einladungen bleiben getrennt.

## Logo und App-Icon

Für B5.1 stehen die Schrift mit orangefarbenen Schritten in public/wordmark.svg und das Wegsymbol mit Zielpunkt in public/icon.svg. Das blaue Symbol für den Android-Helfer liegt separat in android/artwork/connect.png. Nach einer Änderung mit node scripts/export-brand.mjs die PWA-Icons und Android-Ressourcen exportieren, den Offline-Cache aktualisieren und den Helfer neu bauen. Der bisherige JSON-Kennzeichner Fort.Schritt bleibt für bestehende Sicherungen gleich.

## Android

Das Build-Skript benötigt das Android SDK 34 mit Build Tools 34.0.0, ein JDK und die Umgebungsvariablen ANDROID_HOME, KEYSTORE und STOREPASS. Für Updates der direkt installierten APK den ursprünglichen Signierschlüssel verwenden. Das Skript prüft vor dem Ersetzen des Downloads die Signatur und vergleicht das Zertifikat mit dem öffentlichen SHA-256-Fingerabdruck in android/signing-cert.sha256. Bei Abweichungen die Signatursicherung wiederherstellen. Keystore, Passwörter und Sicherungen gehören ausschließlich in private Verzeichnisse außerhalb des Projekts. Beim Öffnen und bei der Rückgabe prüft Connect zuerst die Startadresse und den Geltungsbereich der installierten WebAPK. Danach versucht der Helfer, den Link durch Android in einer passenden App öffnen zu lassen. Als Rückfall dienen Chrome und anschließend der Standardbrowser. Eine reine Startbildschirm-Verknüpfung hat keinen eigenen Android-Paketnamen. Bei einem Hostwechsel müssen ROOT in PwaLauncher.java und der queries-Eintrag im Android-Manifest übereinstimmen. Nach einer expliziten Anforderung auf dem Handy liest der Helfer die Schrittzahl über HealthConnectManager aus und übergibt Tageswerte nach Bestätigung verschlüsselt im URL-Fragment an fort.schritt. Die Web-App verwirft den temporären Schlüssel nach dem Abruf. JSON-Export über die Android-Dateiauswahl bleibt unabhängig davon möglich. Der Helfer benötigt keine Internetberechtigung.

Ab Version 0.1.5 legt die PWA den Zeitraum für Connect fest. Der Standard folgt der gewählten Ansicht. „Schritte abrufen“ übergibt die Grenzen einschließlich beider Kalendertage. Die PWA bietet auch einzelne Jahre, die letzten 30 Tage, diese Woche und einen frei festgelegten Zeitraum an. In Connect bleiben die Lesefreigabe, die Bestätigung der Übergabe und der Export als JSON. Für frühere Daten kann eine zusätzliche Verlaufsfreigabe erforderlich sein. Es gibt keinen Abruf im Hintergrund.

„Alle Jahre abrufen“ sucht in jährlichen Abfragen bis einschließlich 2000 weiter, auch über leere Jahre hinweg. Die verschlüsselte Übergabe gruppiert die Tageswerte großer Zeiträume nach Monat. Ausgelassene Tage bleiben leer, ein erfasster Wert von null bleibt erhalten. Bei Abbruch gibt es keine teilweise Übergabe. In der PWA lassen sich die Tageswerte des gewählten Zeitraums direkt als JSON exportieren. Die separate Sicherung enthält auch Strecken und Einstellungen.

Für einen ausgewählten Tag und bei üblichen Abrufen einschließlich heute kann die PWA zusätzlich eine Minutenreihe für diesen einen Tag anfordern. „Ziele“ → „Tag“ → „Erreicht“ ermöglicht das Nachladen einzelner Tage. Connect liest dabei Zeitintervalle über `aggregateGroupByDuration`, begrenzt auf den Wiener Kalendertag. Auch beim Wechsel der Sommerzeit bleiben die Intervalle chronologisch. Die angenäherte Uhrzeit einer Ankunft ist die Minute, in der die kumulierten Schritte erstmals die erforderliche Strecke ergeben. Bei fehlenden oder widersprüchlichen Werten bleibt die Uhrzeit offen. Eine Änderung der Tageszahl macht die alte Zeitreihe ungültig. Die Minutenwerte bleiben lokal, außerhalb von Geräteabgleich, Challenges und JSON-Dateien.

Die PWA erinnert auf der Karte, wenn für die laufende Woche ab Montag kein passender Health-Connect-Wert übernommen wurde. Der Hinweis lässt sich bis zum nächsten Montag ausblenden. Die Berechnung verwendet Wiener Ortszeit.

## Starttests

Die signierte Sideload-APK ist nicht Teil dieses Repositories. Für die Tests, die die ausgelieferte APK prüfen, kann die zum Stand dieses Quelltexts passende APK aus der öffentlichen Web-App bezogen werden:

```sh
curl -fL 'https://fortschritt.endruuu.chatgpt.site/Fort.Schritt-Connect.apk?v=0.1.5' -o public/Fort.Schritt-Connect.apk
printf '%s  %s\n' '20bc8022e124a3e2b58b4998761a747d5dc7488ffe2ebd9273a7f3f7532244bf' public/Fort.Schritt-Connect.apk | sha256sum -c -
```

Ändert sich die APK auf der Website, muss für diese Tests die zum Quellstand passende Version verwendet werden. Die Android-Variante für Google Play wird separat mit `android/build-play.sh` gebaut. Produktionszugänge und Signierschlüssel gehören nicht in dieses Repository.

`node --test tests/*.mjs` prüft auch den Aufruf des Helfers, die Version und das APK-Manifest. Die Start- und Rückkehrtests in `bash android/test.sh` simulieren Android 16 mit den Ressourcen der gebauten APK. Das Testszenario umfasst den Start über das App-Symbol, den Aufruf aus der Web-App mit und ohne Leserecht sowie den erneuten Aufbau der Ansicht. Die Rückkehrtests prüfen eine installierte WebAPK, den verschlüsselten Transport synthetischer Tageswerte und den Rückfall auf Browser oder JSON. Dabei werden keine Gesundheitsdaten abgerufen.

Für die Offline-Tests mit JDK 21 zeigt `ROBOLECTRIC_JARS` auf die JAR-Dateien von Robolectric 4.16.1 und JUnit 4.13.2 einschließlich der Laufzeitabhängigkeiten und entpackten classes.jar-Dateien der AndroidX-Testbibliotheken. `ROBOLECTRIC_SDKS` zeigt auf das Verzeichnis mit `android-all-16-robolectric-13921718.jar`.

## Daten

Pro Tag gibt es einen Wert. Fehlende Tage werden bei Rekorden ausgeschlossen. Die Distanz ist Schritte mal Schrittlänge. Routen bestehen aus Großkreisbögen. Zuhause, Strecken und Darstellung bleiben lokal. Bei Kopplung werden Schritte, Tagesziel, Schrittlänge und Zugangsdaten privater Rennen clientseitig mit AES-GCM verschlüsselt. Der Kopplungslink ist einmalig und für zehn Minuten gültig. Gerätezustand wird pro Feld oder Tag nach Änderungszeit zusammengeführt. Zur Auflösung eines Konflikts beim Schreiben auf dem Server dient eine Versionsnummer.

## Gemeinsame Challenges

Rennen sind private Gruppen mit Linkzugang. Zur Rangfolge zählen der Eingang des Zielstands beim Server und sonst die summierten Meter. Auch manuell gemeldete Schritte zählen. Die API hat keine globale Teilnehmer- oder Rennliste. Änderungen von Heimposition und Routen werden nie an die Renn-API übertragen.

Die Option „Automatisch wiederholen“ hält Gruppe, Einladung und Ziel zusammen. Wochen starten montags, ganze Monate jeweils am Ersten. Eigene Zeiträume wiederholen sich lückenlos mit der Länge der ersten Runde einschließlich des Endtags. Ohne Auswahl bleibt das Rennen einmalig. Bei nachträglicher Aktivierung durch den Ersteller bestätigen bisherige Teilnehmer die weiteren Runden einmal in der App. Der Ersteller kann die Serie zum Rundenende beenden. Das Verlassen entfernt die eigenen Ergebnisse aus sämtlichen Runden, das Löschen durch den Ersteller die ganze Gruppe.

Die Datenbank behält die ursprüngliche Runde und speichert jedes weitere Ergebnis nach Gruppe, Spieler und Rundenbeginn. Der Server ermittelt die gültige Runde beim Abruf. Auch nach mehreren ausgelassenen Wochen landet ein veralteter Stand nie in der neuen Runde. Ohne gemeldete Tageswerte bleibt ein Teilnehmer unplatziert. Ein belegter Nullwert zählt als Stand. Die App überträgt beim Öffnen und beim Einlesen neuer Daten nur die Rundensumme und das Datum des jüngsten verwendeten Tageswerts. Für Runden, die ab dem 22. Dezember 2026 enden, nimmt der Server Enddistanzen bis 48 Stunden nach der auf den letzten Rundentag folgenden Wiener Mitternacht an. Zieleinläufe bleiben unverändert: Nur wer das Ziel vor Rundenende gemeldet hat, kann gewinnen. Die nächste Runde startet ohne Verzögerung.

## Eigene Strecken und Ziele

Eine Etappe verbindet zwei aufeinanderfolgende Wegpunkte. Die Entfernung ab Start summiert diese Teilstücke. Beim Speichern und unter „Meine Strecken“ lässt sich pro Strecke ein Startdatum festlegen, ändern oder mit „Alle Tage“ entfernen. Jeder Zeitraum zählt frühestens ab diesem Tag einschließlich. Bei einem zukünftigen Start bleibt der Fortschritt bis dahin bei null. „Gesamt“ zeigt alle Schritte ab dem Startdatum, ohne Datum wie bisher ab dem frühesten erfassten Tag. Ankunftsdatum, Beiträge und Prognosen verwenden dieselben zeitlich begrenzten Daten. Die JSON-Sicherung enthält das Startdatum je Strecke. Am ersten Tag, an dem die Summe die Streckenlänge erreicht, wird der letzte Beitrag auf die Reststrecke begrenzt. Ältere Importe und Änderungen der Schrittlänge können das errechnete Datum verschieben. Vollständige Tageswerte bleiben für Statistik und Erdumfang erhalten. Für den Vergleich am Äquator gilt ein Umfang von 40.075 km.

Unter „Ziele“ zeigt die eigene Strecke den Gesamtstand seit dem Startdatum und die offene Etappe. Der gewählte Zeitraum hebt hervor, welche Kilometer auf die Strecke und speziell auf diese Etappe entfallen. Wechselt eine Etappe innerhalb eines Tages, wird der Beitrag am Wegpunkt aufgeteilt. Die Liste der erreichten Ziele zeigt die drei zuletzt erreichten Orte mit Bild und Ankunftsdatum.

Die Kartenansichten für einen Tag oder Monat zeigen zunächst nur den gegangenen Abschnitt. Mit dem Symbol zum Vergrößern des Ausschnitts lässt sich die gesamte Strecke anzeigen. In der Beitragsliste führt ein Tipp zum markierten Teilstück.

Die Zielansichten verwenden lokale Grafiken. Die Weltkarte für eigene Koordinaten lässt sich mit `node scripts/export-atlas.mjs` aus den vorhandenen Natural-Earth-Daten erstellen. Nach Änderungen an den Grafiken oder dem Webcode die Cache-Version in `public/sw.js` aktualisieren.

## Ankunft, Prognose und Statistik

Ein Ziel ist an dem ersten erfassten Tag des gewählten Zeitraums erreicht, an dem die Summe der zurückgelegten Kilometer die Entfernung des Ziels erreicht. Die Tageswerte geben keine Uhrzeit und keinen tatsächlichen Besuch vor Ort an. Für eine Prognose zählt der Durchschnitt der erfassten, abgeschlossenen Tage. Die Tagesansicht verwendet dafür ein Fenster von 30 Kalendertagen bis zum letzten abgeschlossenen Tag der Auswahl. Die übrigen Ansichten verwenden den gewählten Monat, das Jahr oder den gesamten Verlauf. Der laufende Tag verkürzt bereits die Reststrecke. Die Hochrechnung gilt bei gleichbleibendem Schnitt auch über die Grenze des Zeitraums hinaus.

Der Tagesvergleich und die Wochentage berücksichtigen erfasste Nulltage. Fehlende Tage bleiben offen. Nur abgeschlossene Monate mit einem Wert für jeden Kalendertag zählen für den Monatsvergleich. Der Verlauf zeigt bis zu 14 Kalendertage oder zwölf Monate pro Seite. Die Referenzlinie bezieht sich auf den gesamten gewählten Jahresfilter. Die beiden Stockerl zeigen die jeweils drei höchsten und niedrigsten Schrittzahlen im gewählten Jahresfilter für Tage oder Monate. Die Rangliste steht im Dialog „Alle Ergebnisse“ mit zwölf Zeilen je Seite zur Verfügung.

## Karten

Die lokal gerenderten Übersichtskarten und Ortsnamen basieren auf OpenFreeMap und OpenMapTiles mit OpenStreetMap-Daten unter ODbL. Datenstand der lokalen Kacheln 20261214_190122_pt. Zusätzliche Kacheln können bei Bedarf von OpenFreeMap angefordert werden. Die Weltübersicht und weitere Ortsnamen verwenden Natural Earth. Weitere Lizenzhinweise stehen unter public/lib und in den Einstellungen.
