const CYRILLIC_RE = /[\u0400-\u04FF]/;
const UPPER_CYRILLIC_RE = /[А-ЯЂЈЉЊЋЏЁЇЄЃЌЅЎ]/;
const LOWER_CYRILLIC_RE = /[а-яђјљњћџёїєѓќѕў]/;

const DIGRAPH_MAP = {
  Љ: { title: 'Lj', upper: 'LJ' },
  Њ: { title: 'Nj', upper: 'NJ' },
  Џ: { title: 'Dž', upper: 'DŽ' },
  Ю: { title: 'Ju', upper: 'JU' },
  Я: { title: 'Ja', upper: 'JA' },
  Ё: { title: 'Jo', upper: 'JO' },
  Щ: { title: 'Šč', upper: 'ŠČ' },
  Ї: { title: 'Ji', upper: 'JI' },
  Є: { title: 'Je', upper: 'JE' },
  Ѕ: { title: 'Dz', upper: 'DZ' },
};

const CHAR_MAP = {
  // Serbian Cyrillic uppercase
  А: 'A',
  Б: 'B',
  В: 'V',
  Г: 'G',
  Д: 'D',
  Ђ: 'Đ',
  Е: 'E',
  Ж: 'Ž',
  З: 'Z',
  И: 'I',
  Ј: 'J',
  К: 'K',
  Л: 'L',
  М: 'M',
  Н: 'N',
  О: 'O',
  П: 'P',
  Р: 'R',
  С: 'S',
  Т: 'T',
  Ћ: 'Ć',
  У: 'U',
  Ф: 'F',
  Х: 'H',
  Ц: 'C',
  Ч: 'Č',
  Ш: 'Š',
  // Serbian Cyrillic lowercase
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  ђ: 'đ',
  е: 'e',
  ж: 'ž',
  з: 'z',
  и: 'i',
  ј: 'j',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  ћ: 'ć',
  у: 'u',
  ф: 'f',
  х: 'h',
  ц: 'c',
  ч: 'č',
  ш: 'š',
  // Serbian Cyrillic lowercase digraphs
  љ: 'lj',
  њ: 'nj',
  џ: 'dž',
  // Russian / Macedonian / Bulgarian / Ukrainian fallbacks
  Й: 'J',
  й: 'j',
  Ы: 'I',
  ы: 'i',
  Э: 'E',
  э: 'e',
  ю: 'ju',
  я: 'ja',
  ё: 'jo',
  щ: 'šč',
  Ь: '',
  ь: '',
  Ъ: '',
  ъ: '',
  І: 'I',
  і: 'i',
  ї: 'ji',
  є: 'je',
  Ґ: 'G',
  ґ: 'g',
  Ѓ: 'Đ',
  ѓ: 'đ',
  Ќ: 'Ć',
  ќ: 'ć',
  ѕ: 'dz',
  Ў: 'U',
  ў: 'u',
};

export function cyrillicToLatin(text) {
  if (text === null || text === undefined) return '';
  const str = typeof text === 'string' ? text : String(text);
  if (!str || !CYRILLIC_RE.test(str)) return str;

  let out = '';
  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i];
    const digraph = DIGRAPH_MAP[ch];
    if (digraph) {
      const prev = i > 0 ? str[i - 1] : '';
      const next = i + 1 < str.length ? str[i + 1] : '';
      const hasUpperNext = Boolean(next && UPPER_CYRILLIC_RE.test(next));
      const hasUpperPrev = Boolean(prev && UPPER_CYRILLIC_RE.test(prev));
      const hasLowerNext = Boolean(next && LOWER_CYRILLIC_RE.test(next));
      const useUpper = hasUpperNext || (hasUpperPrev && !hasLowerNext);
      out += useUpper ? digraph.upper : digraph.title;
      continue;
    }

    if (Object.prototype.hasOwnProperty.call(CHAR_MAP, ch)) {
      out += CHAR_MAP[ch];
    } else {
      out += ch;
    }
  }
  return out;
}
