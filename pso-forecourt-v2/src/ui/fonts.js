// Embedded OFL fonts (Inter, Noto Naskh Arabic for Sindhi, Noto Nastaliq Urdu) so trilingual
// signage renders identically offline on any laptop. Licences: assets/fonts/LICENSE-*.txt
import inter400 from '../../assets/fonts/inter-latin-400-normal.woff2';
import inter600 from '../../assets/fonts/inter-latin-600-normal.woff2';
import inter800 from '../../assets/fonts/inter-latin-800-normal.woff2';
import naskh400 from '../../assets/fonts/noto-naskh-arabic-arabic-400-normal.woff2';
import naskh700 from '../../assets/fonts/noto-naskh-arabic-arabic-700-normal.woff2';
import nastaliq from '../../assets/fonts/noto-nastaliq-urdu-arabic-400-normal.woff2';
export async function loadFonts() {
  const list = [
    ['Inter', inter400, '400'], ['Inter', inter600, '600'], ['Inter', inter600, '700'], ['Inter', inter800, '800'],
    ['Noto Naskh Arabic', naskh400, '400'], ['Noto Naskh Arabic', naskh700, '700'], ['Noto Nastaliq Urdu', nastaliq, '400'], ['Noto Nastaliq Urdu', nastaliq, '700'],
  ];
  await Promise.all(list.map(async ([fam, url, w]) => {
    try { const f = new FontFace(fam, `url(${url})`, { weight: w }); await f.load(); document.fonts.add(f); } catch { /* fall back to system fonts */ }
  }));
}
