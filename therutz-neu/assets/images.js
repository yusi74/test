/* Demo-Bilder (Unsplash, frei nutzbar). Zum Ersetzen durch die echten Fotos des Kunden:
   die URL einfach durch einen lokalen Pfad ersetzen (z. B. "assets/img/laden.jpg").
   Fehlt ein Bild, bleibt automatisch ein eleganter Farbverlauf stehen. */
const U = id => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&q=70&w=1400`;
window.RUTZ_IMG = {
  hero:   U('1441984904996-e0b6ba687e04'),
  mode:   U('1490481651871-ab68de25d43d'),
  mode2:  U('1445205170230-053b83016050'),
  bretz:  U('1555041469-a586c61ea9bc'),
  bretz2: U('1493663284031-b7e3aefcae8e'),
  car:    U('1503376780353-7e6692767b70'),
  bar:    U('1514933651103-005eec06c04b'),
  g1: U('1441984904996-e0b6ba687e04'), g2: U('1490481651871-ab68de25d43d'), g3: U('1555041469-a586c61ea9bc'),
  g4: U('1503376780353-7e6692767b70'), g5: U('1514933651103-005eec06c04b'), g6: U('1445205170230-053b83016050'),
};
