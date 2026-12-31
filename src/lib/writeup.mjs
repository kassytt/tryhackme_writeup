// rooms/*.md を解析する。frontmatter は使わず、CLAUDE.md のテンプレートにある
// 「# ルーム名 - TryHackMe Writeup」と冒頭のメタ情報リストから値を取り出す。

const META_KEYS = {
  実施日: 'date',
  難易度: 'difficulty',
  ジャンル: 'genre',
  対象環境: 'target',
  使用ツール: 'tools',
};

/** 公開してはいけない可能性が高い記述を探し、[行番号, 理由] の一覧を返す */
export function findLeaks(source) {
  const leaks = [];
  source.split('\n').forEach((line, i) => {
    for (const [, inner] of line.matchAll(/\b(?:THM|flag|hackIT)\{([^}`"']+)\}/gi)) {
      if (!/^(\*+|\.{3})$/.test(inner)) leaks.push([i + 1, 'マスクされていないフラグ']);
    }
    // THM の演習機と VPN が使う 10.0.0.0/8、家庭内 LAN の 192.168.0.0/16。
    // 直後が「/数字」のものはネットワーク表記とみなして除く
    if (/(?<![\d.])(?:10\.\d{1,3}|192\.168)\.\d{1,3}\.\d{1,3}(?![\d.]|\/\d)/.test(line)) {
      leaks.push([i + 1, 'IP アドレスの直書き（<TARGET_IP> などに置き換える）']);
    }
  });
  return leaks;
}

export function parseWriteup(source, fileName) {
  const fail = (message) => {
    throw new Error(`rooms/${fileName}: ${message}`);
  };

  const id = fileName.replace(/\.md$/, '');
  if (!/^\d{4}-\d{2}-\d{2}_[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) {
    fail('ファイル名を YYYY-MM-DD_<room-slug>.md の形式にしてください');
  }

  const leaks = findLeaks(source);
  if (leaks.length > 0) {
    fail(`公開前に修正してください\n${leaks.map(([n, why]) => `  ${n} 行目: ${why}`).join('\n')}`);
  }

  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const title = lines[0].match(/^# (.+?) - TryHackMe Writeup\s*$/)?.[1];
  if (!title) fail('1 行目を「# ルーム名 - TryHackMe Writeup」にしてください');

  const bodyStart = lines.findIndex((l) => l.startsWith('## '));
  if (bodyStart === -1) fail('「## 」で始まる見出しがありません');

  const meta = {};
  for (const line of lines.slice(1, bodyStart)) {
    const m = line.match(/^- \*\*(.+?)\*\*[:：]\s*(.+)$/);
    if (m && META_KEYS[m[1]]) meta[META_KEYS[m[1]]] = m[2].trim();
  }
  for (const [label, key] of Object.entries(META_KEYS)) {
    if (!meta[key]) fail(`「- **${label}**: 」がありません`);
  }
  if (!id.startsWith(`${meta.date}_`)) fail('実施日とファイル名の日付が一致しません');

  // 執筆者向けのチェックリストはサイトに載せない
  let body = lines.slice(bodyStart);
  const checklist = body.findIndex((l) => /^## .*コミット・プッシュ前の確認/.test(l));
  if (checklist !== -1) {
    const next = body.findIndex((l, i) => i > checklist && l.startsWith('## '));
    body = [...body.slice(0, checklist), ...(next === -1 ? [] : body.slice(next))];
  }

  return {
    id,
    body: body.join('\n').trim() + '\n',
    data: {
      title,
      date: meta.date,
      difficulty: meta.difficulty,
      genres: meta.genre.replace(/（.*?）/g, '').split('/').map((g) => g.trim()).filter(Boolean),
      target: meta.target,
      tools: meta.tools,
    },
  };
}
