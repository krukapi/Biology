/* อวตารพิกเซลตามเกรด (0–4) ชาย/หญิง — วาดเป็น SVG จากตารางตัวอักษร 16×18
   ตัวละครเดียวกันที่ได้อุปกรณ์เพิ่มตามเกรด */
(function () {
  const PAL = {
    K: '#1a1a2e', S: '#f2c79b', H: '#5a3a22', h: '#8a5a32', E: '#1a1a2e', W: '#ffffff', A: '#e0e6f0',
    L: '#9ccbf4', G: '#f2b33d', Y: '#fff3d0', R: '#c0392b', r: '#8e2a20', p: '#f48fb1', U: '#7b5cd6'
  };
  const ARMOR = {
    plain: { a: '#1fa6a0', d: '#0f6e66', g: '#1fa6a0' },
    teal:  { a: '#1fa6a0', d: '#0f6e66', g: '#f2b33d' },
    purple:{ a: '#7b5cd6', d: '#4b3a8c', g: '#f2b33d' },
    gold:  { a: '#f2b33d', d: '#b9821c', g: '#fff3d0' }
  };
  const HEAD = {
    m: [
      '................',
      '.....KKKKKK.....',
      '....KHHHHHHK....',
      '...KHHHHHHHHK...',
      '...KHSSSSSSHK...',
      '...KSSSSSSSSK...',
      '...KSESSSSESK...',
      '...KSSSSSSSSK...',
      '....KSSrrSSK....',
      '.....KKKKKK.....'],
    f: [
      '................',
      '.....KKKKKK.....',
      '....KHHHHHHKpp..',
      '...KHHHHHHHHKp..',
      '..KHHSSSSSSHHK..',
      '..KHSSSSSSSSHK..',
      '..KHSESSSSESHK..',
      '..KHSSSSSSSSHK..',
      '..KHHSSrrSSHHK..',
      '..KHHKKKKKKHHK..']
  };
  const BODY = {
    m: [
      '....KgaaaagK....',
      '...KSdaggadSK...',
      '...KSdaaaadSK...',
      '....KddddddK....',
      '....KddKKddK....',
      '....KddKKddK....',
      '...KKKK..KKKK...',
      '................'],
    f: [
      '....KgaaaagK....',
      '...KSdaggadSK...',
      '...KSdaaaadSK...',
      '...KddddddddK...',
      '..KddddddddddK..',
      '....KSSKKSSK....',
      '...KKKK..KKKK...',
      '................']
  };
  // ชิ้นส่วนเสริม: [แถวเริ่ม, คอลัมน์เริ่ม, แถวของตัวอักษร] ('.' = ไม่ทับ)
  const PART = {
    goggles: [5, 3, ['KLLLSSLLLK', 'KLELSSLELK']],
    band:    [2, 4, ['KGGGGGGK']],
    crown:   [0, 5, ['G.GG.G', 'GYGGYG', 'GGGGGG']],
    bag:     [11, 13, ['KKK', 'KAK', 'KKK']],
    lens:    [8, 0, ['.KK.', 'KLLK', 'KLLK', '.KK.', '..KK']],
    cell:    [8, 0, ['.KK.', 'KLLK', 'KUUK', 'KLLK', '.KK.']],
    staff:   [1, 14, ['L', 'L', 'G', 'L', 'G', 'L', 'G', 'L', 'G', 'L', 'G', 'L', 'G', 'L', 'G', 'G']],
    shield:  [10, 0, ['KKKK', 'KRGR', 'KGRG', 'KRGR', '.KK.']],
    cape:    [10, 1, ['RR..........RR', 'Rr..........rR', 'Rr..........rR', 'Rr..........rR', 'r............r', 'r............r']]
  };
  const GEAR = {
    '0':   { armor: 'plain', parts: ['goggles'] },
    '1':   { armor: 'plain', parts: ['goggles', 'bag'] },
    '1.5': { armor: 'plain', parts: ['bag', 'lens'] },
    '2':   { armor: 'teal', parts: ['band', 'lens'] },
    '2.5': { armor: 'teal', parts: ['band', 'cell'] },
    '3':   { armor: 'teal', parts: ['band', 'staff'] },
    '3.5': { armor: 'purple', parts: ['band', 'staff', 'shield'] },
    '4':   { armor: 'gold', parts: ['crown', 'cape', 'staff'] }
  };
  function grid(grade, sex) {
    const g = GEAR[String(grade)] || GEAR['0'], s = sex === 'f' ? 'f' : 'm';
    const rows = HEAD[s].concat(BODY[s]).map(r => r.split(''));
    const under = g.parts.includes('cape') ? PART.cape : null;
    if (under) under[2].forEach((r, i) => r.split('').forEach((c, j) => {
      const y = under[0] + i, x = under[1] + j; if (c !== '.' && rows[y][x] === '.') rows[y][x] = c;
    }));
    g.parts.filter(p => p !== 'cape').forEach(p => {
      const [y0, x0, art] = PART[p];
      if (p === 'goggles' && s === 'f') return paint(rows, 5, 4, ['LLLSSLLL', 'LELSSLEL']);
      paint(rows, y0, x0, art);
    });
    return { rows, armor: ARMOR[g.armor] };
  }
  function paint(rows, y0, x0, art) {
    art.forEach((r, i) => r.split('').forEach((c, j) => { if (c !== '.' && rows[y0 + i]) rows[y0 + i][x0 + j] = c; }));
  }
  window.avatarSVG = function (grade, sex, label) {
    const { rows, armor } = grid(grade, sex);
    let out = '';
    rows.forEach((r, y) => r.forEach((c, x) => {
      const col = armor[c] || PAL[c];
      if (col) out += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${col}"/>`;
    }));
    return `<svg viewBox="0 0 16 18" shape-rendering="crispEdges" role="img" aria-label="${label || ''}">${out}</svg>`;
  };
})();
