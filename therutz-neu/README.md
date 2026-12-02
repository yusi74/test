# THE RUTZ – neue Website (Entwurf)

Statische, mehrseitige Website (HTML/CSS/JS, kein Build nötig) als moderner Relaunch von therutz.ch.

```bash
cd therutz-neu && python3 -m http.server 8080   # → http://localhost:8080
```

Seiten: `index` · `mode` · `bretz` · `car-concierge` · `clan` · `kontakt` · `impressum` · `datenschutz`

## Was ist drin
- Dunkel-luxuriöses Design (Anthrazit, Kupfer-Akzent, Cormorant Garamond + Inter), Parallax-Hero, Einblend-Animationen, Marquee, responsive bis Handy, Burger-Menü
- **Öffnungszeiten live** («Jetzt geöffnet · bis 18.00 Uhr»), heutiger Tag hervorgehoben, Freitags-Apérutz bis 20.00 Uhr
- **Kontakt-/Terminformular** und **Clan-Newsletter** mit Validierung und Spam-Schutz (Honeypot)
- **Instagram-Galerie** (Bildkacheln mit Link zu @therutz.ch)
- SEO: Titel/Description pro Seite, Open-Graph, schema.org-Daten (ClothingStore)
- Barrierefreiheit: Skip-Link, Fokusanzeige, `prefers-reduced-motion`

## Vor der Übergabe an den Kunden
1. **Bilder:** Aktuell Unsplash-Demobilder (`assets/images.js`). Echte Fotos in `assets/img/` ablegen und die URLs in `images.js` ersetzen. Ohne Bild bleibt ein Farbverlauf stehen.
2. **Formulare:** Ohne Server öffnen sie das E-Mail-Programm (mailto an clan@therutz.ch). Für echten Versand z. B. Formspree/Netlify Forms oder ein kleines Backend anbinden; für den Newsletter einen Dienst (Mailchimp, Brevo).
3. **Rechtliches:** `impressum.html` und `datenschutz.html` sind Platzhalter – Texte vom Kunden bzw. Rechtsberatung einsetzen (Google Fonts und Unsplash erwähnen oder lokal einbinden).
4. **Inhalte:** Texte stammen von der bisherigen Website; Kopien auf Clan-Seite und Zitate mit dem Kunden abstimmen. Fahrzeugliste = Stand der alten Seite.
5. **Instagram-Feed:** Für den echten Live-Feed ein Embed/Widget verwenden.
6. **Kartenkachel:** verlinkt auf Google Maps; bei Bedarf Einbettung hinzufügen.
