/**
 * Contenido del curso de japonés. Todo se practica HABLANDO.
 * - `ja`: cómo se escribe de forma natural. `kana`: cómo se pronuncia (solo kana; sirve para el romaji).
 * - `alt`: otras formas en que Whisper puede escribir lo mismo (kanji, cifras…); se aceptan al puntuar.
 * Escrito por Claude: los niveles 6 y 7 conviene que los revise una persona nativa antes de fiarse de los matices de cortesía.
 */

export interface Item {
  ja: string;
  kana: string;
  es: string;
  alt: string[];
}

export interface Lesson {
  id: string;
  title: string;
  goal: string;
  items: Item[];
}

export interface Level {
  id: string;
  number: number;
  title: string;
  summary: string;
  lessons: Lesson[];
}

const i = (ja: string, kana: string, es: string, ...alt: string[]): Item => ({ ja, kana, es, alt });

export const LEVELS: Level[] = [
  {
    id: 'n0',
    number: 0,
    title: 'Hiragana hablado',
    summary: 'Los sonidos del japonés, a través de palabras sencillas que ya vas a oír por la calle.',
    lessons: [
      {
        id: 'n0-vocales',
        title: 'Las cinco vocales',
        goal: 'a, i, u, e, o',
        items: [i('あい', 'あい', 'amor', '愛', '藍', '会い', '合い'), i('いえ', 'いえ', 'casa', '家', '言え'), i('うみ', 'うみ', 'mar', '海', '膿'), i('えき', 'えき', 'estación', '駅', '液', '益'), i('おと', 'おと', 'sonido', '音'), i('あお', 'あお', 'azul', '青', '碧', '蒼')],
      },
      {
        id: 'n0-ka',
        title: 'Fila K',
        goal: 'ka, ki, ku, ke, ko',
        items: [i('かさ', 'かさ', 'paraguas', '傘', '笠', '嵩'), i('きく', 'きく', 'oír, escuchar', '聞く', '聴く', '菊', '効く', '利く'), i('くるま', 'くるま', 'coche', '車'), i('いけ', 'いけ', 'estanque', '池', '行け', '生け'), i('ここ', 'ここ', 'aquí', '此処', '個々'), i('あき', 'あき', 'otoño', '秋', '空き', '飽き')],
      },
      {
        id: 'n0-sa-ta',
        title: 'Filas S y T',
        goal: 'sa, shi, su, se, so · ta, chi, tsu, te, to',
        items: [i('さけ', 'さけ', 'sake', '酒', '鮭'), i('すし', 'すし', 'sushi', '寿司', '鮨', '鮓'), i('せかい', 'せかい', 'mundo', '世界'), i('たこ', 'たこ', 'pulpo', '蛸', '凧', '胼胝'), i('つき', 'つき', 'luna', '月', '付き', '突き'), i('てら', 'てら', 'templo', '寺')],
      },
      {
        id: 'n0-na-ha',
        title: 'Filas N y H',
        goal: 'na, ni, nu, ne, no · ha, hi, fu, he, ho',
        items: [i('なつ', 'なつ', 'verano', '夏'), i('にく', 'にく', 'carne', '肉'), i('ねこ', 'ねこ', 'gato', '猫'), i('ふね', 'ふね', 'barco', '船', '舟'), i('ひと', 'ひと', 'persona', '人'), i('へや', 'へや', 'habitación', '部屋')],
      },
      {
        id: 'n0-ma-ra',
        title: 'Filas M, Y, R y W',
        goal: 'ma, mi, mu, me, mo · ya, yu, yo · ra, ri, ru, re, ro · wa, n',
        items: [i('みず', 'みず', 'agua', '水'), i('やま', 'やま', 'montaña', '山'), i('ゆき', 'ゆき', 'nieve', '雪', '行き'), i('さくら', 'さくら', 'cerezo en flor', '桜'), i('りんご', 'りんご', 'manzana', 'リンゴ'), i('わたし', 'わたし', 'yo', '私', '渡し')],
      },
    ],
  },
  {
    id: 'n1',
    number: 1,
    title: 'Primeras palabras',
    summary: 'Saludos, cortesía y presentarte. Lo que dirás cada día.',
    lessons: [
      {
        id: 'n1-saludos',
        title: 'Saludos',
        goal: 'Saludar en cualquier momento del día',
        items: [
          i('おはようございます', 'おはようございます', 'Buenos días'),
          i('こんにちは', 'こんにちわ', 'Hola / Buenas tardes', 'こんにちわ'),
          i('こんばんは', 'こんばんわ', 'Buenas noches (al llegar)', 'こんばんわ'),
          i('ありがとうございます', 'ありがとうございます', 'Muchas gracias'),
          i('すみません', 'すみません', 'Perdone / Disculpe', '済みません'),
          i('さようなら', 'さようなら', 'Adiós', 'さよなら', '左様なら'),
        ],
      },
      {
        id: 'n1-cortesia',
        title: 'Sí, no y cortesía',
        goal: 'Responder y pedir con educación',
        items: [
          i('はい', 'はい', 'Sí', '灰', '肺'),
          i('いいえ', 'いいえ', 'No'),
          i('お願いします', 'おねがいします', 'Por favor (te lo pido)'),
          i('大丈夫です', 'だいじょうぶです', 'Estoy bien / No hace falta'),
          i('分かりません', 'わかりません', 'No entiendo', 'わかりません'),
          i('ごめんなさい', 'ごめんなさい', 'Lo siento'),
        ],
      },
      {
        id: 'n1-presentarse',
        title: 'Presentarte',
        goal: 'Decir quién eres y pedir que hablen despacio',
        items: [
          i('はじめまして', 'はじめまして', 'Encantado/a de conocerte', '初めまして'),
          i('よろしくお願いします', 'よろしくおねがいします', 'Mucho gusto / Cuento contigo'),
          i('私はスペイン人です', 'わたしわすぺいんじんです', 'Soy español/a', 'わたしはスペイン人です'),
          i('お名前は何ですか', 'おなまえわなんですか', '¿Cómo te llamas?'),
          i('日本語は少し話せます', 'にほんごわすこしはなせます', 'Hablo un poco de japonés'),
          i('ゆっくり話してください', 'ゆっくりはなしてください', 'Hable despacio, por favor'),
        ],
      },
    ],
  },
  {
    id: 'n2',
    number: 2,
    title: 'Números, precios y horas',
    summary: 'Entender cuánto cuesta algo y a qué hora pasa.',
    lessons: [
      {
        id: 'n2-numeros',
        title: 'Contar hasta diez',
        goal: '1 a 10',
        items: [
          i('いち、に、さん', 'いち、に、さん', '1, 2, 3', '一、二、三', '1、2、3', '123'),
          i('よん、ご、ろく', 'よん、ご、ろく', '4, 5, 6', '四、五、六', '4、5、6', '456'),
          i('なな、はち、きゅう', 'なな、はち、きゅう', '7, 8, 9', '七、八、九', '7、8、9', '789'),
          i('じゅう', 'じゅう', '10', '十', '10', '銃', '重'),
          i('にじゅう', 'にじゅう', '20', '二十', '20'),
          i('ひゃく', 'ひゃく', '100', '百', '100'),
        ],
      },
      {
        id: 'n2-precios',
        title: 'Precios en yenes',
        goal: 'Preguntar y entender precios',
        items: [
          i('いくらですか', 'いくらですか', '¿Cuánto cuesta?'),
          i('百円です', 'ひゃくえんです', 'Son 100 yenes', '100円です'),
          i('千円です', 'せんえんです', 'Son 1.000 yenes', '1000円です', '1,000円です'),
          i('五百円です', 'ごひゃくえんです', 'Son 500 yenes', '500円です'),
          i('一万円です', 'いちまんえんです', 'Son 10.000 yenes', '10000円です', '1万円です'),
          i('これをください', 'これをください', 'Deme esto, por favor'),
        ],
      },
      {
        id: 'n2-hora',
        title: 'Hoy, mañana y la hora',
        goal: 'Hablar de cuándo',
        items: [
          i('今、何時ですか', 'いま、なんじですか', '¿Qué hora es?', '今何時ですか'),
          i('五時です', 'ごじです', 'Son las cinco', '5時です'),
          i('十時半です', 'じゅうじはんです', 'Son las diez y media', '10時半です'),
          i('今日', 'きょう', 'hoy'),
          i('明日', 'あした', 'mañana', 'あす'),
          i('いつですか', 'いつですか', '¿Cuándo es?'),
        ],
      },
    ],
  },
  {
    id: 'n3',
    number: 3,
    title: 'Comer y beber',
    summary: 'Pedir en un restaurante, preguntar qué lleva y pagar.',
    lessons: [
      {
        id: 'n3-restaurante',
        title: 'En el restaurante',
        goal: 'Entrar, sentarte y pedir lo básico',
        items: [
          i('いらっしゃいませ', 'いらっしゃいませ', 'Bienvenido/a (lo dice el personal)'),
          i('二人です', 'ふたりです', 'Somos dos', '2人です'),
          i('メニューをください', 'めにゅーをください', 'El menú, por favor'),
          i('おすすめは何ですか', 'おすすめわなんですか', '¿Qué recomienda?', 'お勧めは何ですか'),
          i('お水をください', 'おみずをください', 'Agua, por favor'),
          i('おいしいです', 'おいしいです', 'Está rico', '美味しいです'),
        ],
      },
      {
        id: 'n3-pedir-pagar',
        title: 'Pedir y pagar',
        goal: 'Pedir, la cuenta y dar las gracias por la comida',
        items: [
          i('ラーメンを一つください', 'らーめんをひとつください', 'Un ramen, por favor', 'ラーメンをひとつください'),
          i('ビールを二つください', 'びーるをふたつください', 'Dos cervezas, por favor', 'ビールをふたつください'),
          i('お会計をお願いします', 'おかいけいをおねがいします', 'La cuenta, por favor'),
          i('カードは使えますか', 'かーどわつかえますか', '¿Se puede pagar con tarjeta?'),
          i('いただきます', 'いただきます', 'Provecho (antes de comer)'),
          i('ごちそうさまでした', 'ごちそうさまでした', 'Gracias por la comida (al terminar)'),
        ],
      },
      {
        id: 'n3-gustos',
        title: 'Dietas y preguntas',
        goal: 'Decir lo que no comes y preguntar qué es',
        items: [
          i('これは何ですか', 'これわなんですか', '¿Qué es esto?'),
          i('辛いですか', 'からいですか', '¿Es picante?'),
          i('肉は食べません', 'にくわたべません', 'No como carne'),
          i('私はベジタリアンです', 'わたしわべじたりあんです', 'Soy vegetariano/a'),
          i('卵が入っていますか', 'たまごがはいっていますか', '¿Lleva huevo?'),
          i('もう少しください', 'もうすこしください', 'Un poco más, por favor'),
        ],
      },
    ],
  },
  {
    id: 'n4',
    number: 4,
    title: 'Moverse por Japón',
    summary: 'Preguntar direcciones, usar el tren con Suica y coger un taxi.',
    lessons: [
      {
        id: 'n4-direcciones',
        title: 'Direcciones',
        goal: 'Preguntar y entender indicaciones',
        items: [
          i('駅はどこですか', 'えきわどこですか', '¿Dónde está la estación?'),
          i('トイレはどこですか', 'といれわどこですか', '¿Dónde está el baño?'),
          i('まっすぐ行ってください', 'まっすぐいってください', 'Siga recto', '真っ直ぐ行ってください'),
          i('右に曲がってください', 'みぎにまがってください', 'Gire a la derecha'),
          i('左に曲がってください', 'ひだりにまがってください', 'Gire a la izquierda'),
          i('近いですか', 'ちかいですか', '¿Está cerca?'),
        ],
      },
      {
        id: 'n4-tren',
        title: 'Tren y Suica',
        goal: 'Moverte en tren y recargar la tarjeta',
        items: [
          i('この電車は京都に行きますか', 'このでんしゃわきょうとにいきますか', '¿Este tren va a Kioto?'),
          i('何番線ですか', 'なんばんせんですか', '¿Qué andén es?'),
          i('次の駅は何ですか', 'つぎのえきわなんですか', '¿Cuál es la próxima estación?'),
          i('スイカをチャージしたいです', 'すいかをちゃーじしたいです', 'Quiero recargar la Suica'),
          i('切符を買いたいです', 'きっぷをかいたいです', 'Quiero comprar un billete'),
          i('ここで降ります', 'ここでおります', 'Me bajo aquí'),
        ],
      },
      {
        id: 'n4-taxi',
        title: 'Taxi',
        goal: 'Dar el destino y pedir que pare',
        items: [
          i('この住所へお願いします', 'このじゅうしょえおねがいします', 'A esta dirección, por favor'),
          i('ホテルまでお願いします', 'ほてるまでおねがいします', 'Al hotel, por favor'),
          i('いくらかかりますか', 'いくらかかりますか', '¿Cuánto costará?'),
          i('急いでいます', 'いそいでいます', 'Tengo prisa'),
          i('ここで止めてください', 'ここでとめてください', 'Pare aquí, por favor'),
          i('ここでいいです', 'ここでいいです', 'Aquí está bien'),
        ],
      },
    ],
  },
  {
    id: 'n5',
    number: 5,
    title: 'Hotel, compras y urgencias',
    summary: 'Lo que necesitas cuando algo importa: alojarte, comprar y pedir ayuda.',
    lessons: [
      {
        id: 'n5-hotel',
        title: 'En el hotel',
        goal: 'Check-in, maletas y preguntas',
        items: [
          i('チェックインをお願いします', 'ちぇっくいんをおねがいします', 'Quiero hacer el check-in'),
          i('予約しています', 'よやくしています', 'Tengo una reserva'),
          i('荷物を預かってください', 'にもつをあずかってください', 'Guárdenme el equipaje, por favor'),
          i('チェックアウトは何時ですか', 'ちぇっくあうとわなんじですか', '¿A qué hora es el check-out?'),
          i('Wi-Fiのパスワードを教えてください', 'わいふぁいのぱすわーどをおしえてください', '¿Me dice la contraseña del wifi?', 'WiFiのパスワードを教えてください', 'ワイファイのパスワードを教えてください'),
          i('タオルをもう一枚ください', 'たおるをもういちまいください', 'Otra toalla, por favor'),
        ],
      },
      {
        id: 'n5-compras',
        title: 'De compras',
        goal: 'Preguntar precios, probar y pedir tax free',
        items: [
          i('これはいくらですか', 'これわいくらですか', '¿Cuánto cuesta esto?'),
          i('もっと安いのはありますか', 'もっとやすいのはありますか', '¿Tiene uno más barato?'),
          i('試してもいいですか', 'ためしてもいいですか', '¿Puedo probármelo?'),
          i('免税できますか', 'めんぜいできますか', '¿Puedo comprar sin impuestos (tax free)?'),
          i('袋は要りません', 'ふくろわいりません', 'No necesito bolsa'),
          i('全部でいくらですか', 'ぜんぶでいくらですか', '¿Cuánto es en total?'),
        ],
      },
      {
        id: 'n5-urgencias',
        title: 'Pedir ayuda',
        goal: 'Frases para una urgencia',
        items: [
          i('助けてください', 'たすけてください', 'Ayúdeme, por favor'),
          i('病院はどこですか', 'びょういんはどこですか', '¿Dónde hay un hospital?'),
          i('救急車を呼んでください', 'きゅうきゅうしゃをよんでください', 'Llame a una ambulancia'),
          i('警察を呼んでください', 'けいさつをよんでください', 'Llame a la policía'),
          i('パスポートをなくしました', 'ぱすぽーとをなくしました', 'He perdido el pasaporte', 'パスポートを無くしました'),
          i('気分が悪いです', 'きぶんがわるいです', 'Me encuentro mal'),
        ],
      },
    ],
  },
  {
    id: 'n6',
    number: 6,
    title: 'Conversar',
    summary: 'Charlar un poco: preguntar, contar lo que hiciste y lo que quieres hacer.',
    lessons: [
      {
        id: 'n6-preguntar',
        title: 'Preguntar y opinar',
        goal: 'Pequeña charla con alguien',
        items: [
          i('お元気ですか', 'おげんきですか', '¿Cómo estás?'),
          i('元気です、ありがとう', 'げんきです、ありがとう', 'Estoy bien, gracias'),
          i('どこから来ましたか', 'どこからきましたか', '¿De dónde vienes?'),
          i('とても楽しいです', 'とてもたのしいです', 'Me lo estoy pasando muy bien'),
          i('すばらしいですね', 'すばらしいですね', 'Es maravilloso, ¿verdad?', '素晴らしいですね'),
          i('また会いましょう', 'またあいましょう', 'Volvamos a vernos'),
        ],
      },
      {
        id: 'n6-pasado',
        title: 'Pasado y deseos',
        goal: 'Lo que hiciste y lo que quieres hacer',
        items: [
          i('昨日は京都に行きました', 'きのうわきょうとにいきました', 'Ayer fui a Kioto'),
          i('ラーメンを食べました', 'らーめんをたべました', 'Comí ramen'),
          i('東京に行きたいです', 'とうきょうにいきたいです', 'Quiero ir a Tokio'),
          i('明日は何をしますか', 'あしたわなにをしますか', '¿Qué vas a hacer mañana?'),
          i('まだ行ったことがありません', 'まだいったことがありません', 'Todavía no he estado'),
          i('もう一度お願いします', 'もういちどおねがいします', 'Otra vez, por favor'),
        ],
      },
      {
        id: 'n6-cotidiano',
        title: 'Situaciones cotidianas',
        goal: 'Pedir permiso y entenderse',
        items: [
          i('どういう意味ですか', 'どういういみですか', '¿Qué significa?'),
          i('英語が話せますか', 'えいごがはなせますか', '¿Habla inglés?'),
          i('写真を撮ってもいいですか', 'しゃしんをとってもいいですか', '¿Puedo hacer una foto?'),
          i('ここに座ってもいいですか', 'ここにすわってもいいですか', '¿Puedo sentarme aquí?'),
          i('楽しかったです', 'たのしかったです', 'Me lo pasé bien'),
          i('本当ですか', 'ほんとうですか', '¿De verdad?'),
        ],
      },
    ],
  },
  {
    id: 'n7',
    number: 7,
    title: 'Japonés profesional',
    summary: 'Cortesía formal (keigo) para el trabajo, reuniones y trato con clientes. Pide a una persona nativa que revise los matices.',
    lessons: [
      {
        id: 'n7-keigo',
        title: 'Cortesía formal',
        goal: 'Lo básico del trato formal',
        items: [
          i('失礼します', 'しつれいします', 'Con su permiso (al entrar o salir)'),
          i('かしこまりました', 'かしこまりました', 'Entendido (muy formal)', '畏まりました'),
          i('少々お待ちください', 'しょうしょうおまちください', 'Espere un momento, por favor'),
          i('お忙しいところ、すみません', 'おいそがしいところ、すみません', 'Perdone que le moleste estando ocupado'),
          i('お世話になっております', 'おせわになっております', 'Gracias por su apoyo (saludo de negocios)'),
          i('申し訳ございません', 'もうしわけございません', 'Lo lamento mucho (muy formal)'),
        ],
      },
      {
        id: 'n7-reuniones',
        title: 'Reuniones y contactos',
        goal: 'Presentaciones y cierre de una reunión',
        items: [
          i('よろしくお願いいたします', 'よろしくおねがいいたします', 'Encantado, cuento con usted (formal)'),
          i('名刺を交換させていただけますか', 'めいしをこうかんさせていただけますか', '¿Me permite intercambiar tarjetas?'),
          i('ご連絡をお待ちしております', 'ごれんらくをおまちしております', 'Quedo a la espera de su respuesta'),
          i('ご確認をお願いいたします', 'ごかくにんをおねがいいたします', 'Le ruego que lo confirme'),
          i('本日はありがとうございました', 'ほんじつわありがとうございました', 'Gracias por su tiempo hoy'),
          i('お先に失礼します', 'おさきにしつれいします', 'Me retiro antes (al salir del trabajo)'),
        ],
      },
    ],
  },
];

export const ALL_LESSONS: Lesson[] = LEVELS.flatMap((l) => l.lessons);

export function findLesson(id: string | undefined): { lesson: Lesson; level: Level } | null {
  for (const level of LEVELS) {
    const lesson = level.lessons.find((l) => l.id === id);
    if (lesson) return { lesson, level };
  }
  return null;
}

/** Formas que se aceptan al puntuar lo que dice la persona. */
export function acceptedForms(item: Item): string[] {
  return [item.ja, item.kana, ...item.alt];
}
