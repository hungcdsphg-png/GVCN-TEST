/* Đọc cấu trúc TXT KHDH theo bộ quy tắc đã dùng cho PPCT định kỳ. */
(function (root) {
  'use strict';

  const SUBJECTS = [
    ['tiengviet', 'Tiếng Việt', ['TV']],
    ['toan', 'Toán', ['Toán học']],
    ['tienganh', 'Tiếng Anh', ['TA', 'English', 'Tiếng Anh (Ngoại ngữ 1)'], 'ngoaingu'],
    ['ngoaingu', 'Ngoại ngữ 1', ['Ngoại ngữ', 'NN', 'NN1', 'Ngoại ngữ 1 (Tự chọn lớp 1-2)']],
    ['daoduc', 'Đạo đức', ['ĐĐ', 'DD']],
    ['tnxh', 'Tự nhiên và Xã hội', ['Tự nhiên xã hội', 'TNXH', 'TN&XH']],
    ['lsdl', 'Lịch sử và Địa lý', ['Lịch sử và Địa lí', 'Lịch sử Địa lí', 'Lịch sử - Địa lí', 'LSĐL', 'LS&ĐL']],
    ['khoahoc', 'Khoa học', ['KH']],
    ['thcn', 'Tin học và Công nghệ', ['Tin học - Công nghệ', 'Tin học, Công nghệ', 'THCN']],
    ['tinhoc', 'Tin học', ['TH']],
    ['congnghe', 'Công nghệ', ['CN']],
    ['gdtc', 'Giáo dục thể chất', ['Thể dục', 'GDTC']],
    ['nghethuat', 'Nghệ thuật', ['Nghệ thuật (Âm nhạc, Mỹ thuật)', 'Âm nhạc và Mĩ thuật', 'Âm nhạc và Mỹ thuật']],
    ['amnhac', 'Nghệ thuật (Âm nhạc)', ['Âm nhạc', 'AN', 'Nghệ thuật - Âm nhạc']],
    ['mithuat', 'Nghệ thuật (Mỹ thuật)', ['Mĩ thuật', 'Mỹ thuật', 'MT', 'Nghệ thuật (Mĩ thuật)', 'Nghệ thuật - Mĩ thuật']],
    ['hdtn', 'Hoạt động trải nghiệm', ['Trải nghiệm', 'HĐTN']],
    ['tdt', 'Tiếng dân tộc thiểu số', ['Tiếng dân tộc thiểu số (Tự chọn)', 'Tiếng dân tộc']],
    ['docthuvien', 'Đọc thư viện', ['ĐTV', 'DTV']],
  ];

  const clean = value => String(value ?? '').normalize('NFC').replace(/\s+/gu, ' ').trim();
  const fold = value => clean(value).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
  const key = value => fold(value).replace(/&/g, ' va ').replace(/[^a-z0-9]+/g, ' ').trim();

  const aliases = new Map();
  for (const [id, name, names, limit = id] of SUBJECTS) {
    const subject = { id, name, limit };
    for (const label of [name, ...names]) aliases.set(key(label), subject);
  }
  function subjectLabel(value) {
    return key(String(value ?? '').replace(/\.(?:txt|xlsx?|docx|pdf)$/i, ''))
      .replace(/^(?:(?:ke hoach day hoc|phan phoi chuong trinh|ppct|ten mon|phan mon|mon hoc|mon) )+/, '');
  }

  const SHORT_GRADE = / ([1-5])(?:[a-z][a-z0-9]*)?$/;
  function subjectOf(value) {
    const label = subjectLabel(value);
    return aliases.get(label)
      || aliases.get(label.replace(/ (?:khoi(?: lop)?|lop|nam hoc)\s*\d.*$/, ''))
      || aliases.get(label.replace(SHORT_GRADE, ''));
  }


  const KHDH_HEADING = /^m[oô]n\s+\d+\s*:\s*(.+?)\s*[-–—]\s*kh[oố]i\s*([1-5])\s*$/iu;
  const KHDH_FIELDS = new Map([
    ['bai hoc tiet day', 'title'], ['thoi luong', 'duration'], ['chu de mach nd', 'topicText'],
    ['dieu chinh tich hop', 'adjustments'], ['ghi chu', 'notes'], ['yeu cau can dat', 'focus'],
  ]);

  const distinct = values => [...new Set(values)];
  const sequence = (start, end) => Array.from({ length: end - start + 1 }, (_, index) => start + index);
  const numberedLesson = title => fold(title).match(/^bai\s+(\d{1,3})\s*[.:\-–—]/)?.[1];
  const sessionOf = title => Number(fold(title).match(/(?:\(\s*|\s+[-–:]\s*)(?:tiet|t)\s*(\d{1,2})\s*\)?\s*$/)?.[1]);
  const baseLesson = title => key(title).replace(/ (?:tiet ?|t ?)\d{1,2}$/, '');
  const lessonTitle = title => clean(title.replace(/\(\s*\d{1,3}\s*tiết\s*\)/giu, ''));
  const summaryLabel = value => /^(?:tong$|tong (?:so tiet|hoc k[iy]|ca nam)\b|hoc k[iy] (?:i{1,2}|[12])(?:\s*\(|$)|ca nam(?: hoc)?(?:\s*\(|$))/.test(fold(value));
  const supplementaryLesson = title => /^(?:on toan|bt toan|toan bs|tieng viet bs|cckt tieng viet|bai tap cung co ktkn va ptnl)\b/.test(fold(title));

  function readKhdhTime(value) {
    const text = fold(value);
    const phase = Number(text.match(/\(hoc k[iy]\s*([12])\)\s*$/)?.[1]) || 0;
    const [rawWeeks, rawMonths = ''] = text.replace(/\s*\(hoc k[iy]\s*[12]\)\s*$/, '').split('/');
    const months = distinct((rawMonths.match(/\d{1,2}/g) || []).map(Number).filter(month => month >= 1 && month <= 12));
    const weekText = rawWeeks.replace(/\b(?:tuan(?=\s|\d)|tu\b)\s*/g, '').trim()
      .replace(/(\d\s*(?:>|-|den)\s*\d)\s+(\d)(?=[.\s]*$)/, '$1$2');
    const weeks = [];
    if (/^\d[\d\s.,>–—-]*(?:den[\d\s.,>–—-]+)*$/.test(weekText)) {
      for (const match of weekText.matchAll(/(\d{1,2})(?:\s*(?:den|->|[>–—-])\s*(\d{1,2}))?/g)) {
        const start = Number(match[1]);
        const end = Number(match[2] || start);
        if (start >= 1 && start <= end && end <= 53) weeks.push(...sequence(start, end));
      }
    }
    return { weeks: distinct(weeks).sort((a, b) => a - b), months, phase };
  }

  function readPeriodList(value, expected) {
    const text = clean(value).replace(/,\s*(?:…|\.{2,})\s*,?/g, '–');
    if (/^\d{4,6}$/.test(text) && expected > 1) {
      // Một số dòng ghi 357358 thay cho 357,358.
      for (let width = 1; width <= 3; width++) {
        const first = Number(text.slice(0, width));
        const periods = sequence(first, first + expected - 1);
        if (periods.join('') === text) return periods;
      }
      return [];
    }
    if (!/^\d{1,3}(?:\s*[,.;\-–—]\s*\d{1,3})*$/.test(text)) return [];
    const periods = [];
    for (const match of text.matchAll(/(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?/g)) {
      const start = Number(match[1]);
      const end = Number(match[2] || start);
      if (start && end >= start) periods.push(...sequence(start, end));
    }
    return distinct(periods).sort((a, b) => a - b);
  }

  function readKhdhDuration(value, title, subject, grade) {
    const text = fold(value);
    const match = text.match(/(?:^|\s)(\d{1,3})\s*tiet\b/);
    const titleCount = Number(fold(title).match(/\(\s*(\d{1,3})\s*tiet\s*\)/)?.[1]) || 0;
    const ordinalText = text.match(/\btiet\s*ppct\s*:\s*(.+)$/)?.[1];
    const count = Number(match?.[1]) || 0;
    if (ordinalText) {
      const ordinals = readPeriodList(ordinalText, count);
      return { count: ordinals.length || count, ordinals, declared: count, invalidOrdinals: !ordinals.length };
    }
    if (/^\d{1,3}$/.test(text)) {
      const number = Number(text);
      return grade === 1 && subject === 'gdtc' ? { count: 1, ordinals: [number] } : { count: number };
    }
    const listed = text.match(/^tiet\s*(\d{1,3})(?:\s+\d{1,2}\s*tiet)?$/);
    if (listed) {
      return { count: 1, declared: count, ordinals: subject === 'khoahoc' ? [Number(listed[1])] : [] };
    }
    const minutes = Number(text.match(/\b(\d{2,4})\s*(?:phut|p\b|[’′'])/)?.[1]);
    if (minutes > 0 && minutes % 35 === 0 && !count) return { count: minutes / 35 };
    const numericMinutes = text.match(/^(\d{1,2})\s*\/\s*\d{2,4}/);
    if (numericMinutes) return { count: Number(numericMinutes[1]) };
    if (count) return { count };
    if (titleCount) return { count: titleCount };
    return { count: 0 };
  }

  function topicOf(lines) {
    const first = clean(lines[0]);
    if (!first || /^(?:(?:\d+[.)]\s*)?(?:doc|viet|noi va nghe|tu va cau|luyen tap)\s*:|[-–]|muc tieu|yeu cau|hoc sinh)/.test(fold(first))) return '';
    if (/^mach noi dung\b/.test(fold(first))) {
      const content = first.split(':')[1]?.trim();
      return content && content.length <= 120 ? content : '';
    }
    let topic = first.replace(/^\*\s*/, '').split(/\s*[-–]\s*Mạch nội dung|\s*\(Thực hiện trong các tuần|\.\s*Từ tuần\b/iu)[0].trim();
    const next = clean(lines[1]);
    const continuation = next && next.length < 100 && !/^[-–(]|^(?:mach noi dung|muc tieu|yeu cau|hoc sinh)\b/.test(fold(next));
    if (continuation && /[:：]\s*$|^phần\s+(?:\d+|[ivx]+)$/iu.test(topic)) {
      topic += (topic.endsWith(':') ? ' ' : ' – ') + next;
    } else if (continuation && /^[A-ZÀ-Ỹ\s]+$/.test(next)) {
      topic += ' ' + next;
    }
    const upperHeading = topic.match(/^((?:CHỦ ĐỀ|CHỦ ĐIỂM)[^:]*:\s*(?:[\p{Lu}\p{M}]+[\s–-]+){2,}[\p{Lu}\p{M}]+)(?=\s+\p{Lu}\p{Ll})/u);
    return upperHeading?.[1] || topic;
  }

  function readKhdh(source) {
    const lines = source.text.normalize('NFC').replace(/^\uFEFF/, '').split(/\r\n?|\n/);
    if (!lines.some(line => KHDH_HEADING.test(line.trim())) || !lines.some(line => /bài học\s*\/\s*tiết dạy\s*:/iu.test(line))) return null;
    const year = lines.slice(0, 12).join(' ').match(/năm học\s*(\d{4})\s*[-–—]\s*(\d{4})/iu);
    const school = lines.slice(0, 12).map(fold).find(line => line.startsWith('truong '));
    const schoolYear = year ? year[1] + '-' + year[2] : '';
    const calendar = year && school ? school + '|' + year[1] + '-' + year[2] : '';
    const sections = [];
    let section;
    let record;
    let field;
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index].trim();
      const heading = line.match(KHDH_HEADING);
      if (heading) {
        const info = subjectOf(heading[1]);
        section = { grade: Number(heading[2]), subject: info?.name || clean(heading[1]),
          subjectId: info?.id, filename: source.label, calendar, schoolYear, records: [] };
        sections.push(section);
        record = null;
        continue;
      }
      if (!section) continue;
      if (/^[ivx]+\. to chuc thuc hien\b/.test(fold(line))) break;
      const marker = line.match(/^\[(\d+)\]\s*(.*)$/);
      if (marker) {
        record = { index: Number(marker[1]), line: index + 1, time: marker[2], fields: {} };
        section.records.push(record);
        field = null;
        continue;
      }
      if (!record || !line || /^[-=]{3,}$/.test(line)) continue;
      const value = line.match(/^-\s*([^:]+):\s*(.*)$/u);
      const nextField = value && KHDH_FIELDS.get(key(value[1]));
      if (nextField) {
        field = nextField;
        record.fields[field] = value[2] ? [value[2]] : [];
      } else if (field) {
        record.fields[field].push(line);
      }
    }
    return sections;
  }

  function expandKhdhRecord(section, record) {
    const { fields, index, line, time } = record;
    const titleLines = fields.title || [];
    const title = clean(titleLines.join(' ').replace(/^[-–]\s*/, ''));
    const duration = clean((fields.duration || []).join(' '));
    if (!title || summaryLabel(title) || (summaryLabel(time) && /^tong/.test(fold(duration)))) return [];
    const schedule = readKhdhTime(time);
    const shared = {
      kind: 'khdh', grade: section.grade, subject: section.subject, subjectId: section.subjectId,
      filename: section.filename, index, line, time, duration,
      focus: clean((fields.focus || []).join(' ')),
      ...schedule, topic: topicOf(fields.topicText || []), supplementary: supplementaryLesson(title),
    };
    const parts = [];
    for (const titleLine of titleLines) {
      if (numberedLesson(titleLine)) parts.push(titleLine);
      else if (parts.length) parts[parts.length - 1] += ' ' + titleLine;
    }
    const numbersOnly = duration.match(/^\d{1,2}(?:\s+\d{1,2})+$/)?.[0];
    const amounts = numbersOnly ? numbersOnly.split(/\s+/).map(Number)
      : [...fold(duration).matchAll(/(\d{1,2})\s*tiet\b/g)].map(match => Number(match[1]));
    if (parts.length > 1 && parts.length === amounts.length && !/tiet\s*ppct/.test(fold(duration))) {
      return parts.map((part, offset) => ({ ...shared, part: offset, title: lessonTitle(part), count: amounts[offset], ordinals: [] }));
    }
    const quantity = readKhdhDuration(duration, title, section.subjectId, section.grade);
    const foldedDuration = fold(duration);
    const minutes = Number(foldedDuration.match(/\b(\d{2,4})\s*(?:phut|p\b)/)?.[1]);
    const durationConflict = /^\d+\s*tiet\s*\//.test(foldedDuration) && minutes && minutes !== quantity.count * 35;
    return [{ ...shared, title: lessonTitle(title), ordinals: [], ...quantity,
      adjustment: durationConflict ? 'Số phút lệch với số tiết. Thống kê theo số tiết ghi trong tệp.' : '' }];
  }

  function assignKhdhParents(records, subjectId) {
    const result = [];
    const activity = /^(?:sinh hoat (?:duoi co|lop)|hoat dong giao duc theo chu de|hdgd theo chu de|hd (?:shdc|gdtcd|shl))\b/;
    const languageActivity = /^(?:doc|viet|noi va nghe|noi nghe|n&n|tu va cau|luyen tap|dmr|ke chuyen|chinh ta)\b/;
    for (let i = 0; i < records.length; i++) {
      const parent = records[i];
      const number = numberedLesson(parent.title);
      const subjectHasGroups = (subjectId === 'toan' && [2, 3].includes(parent.grade)) ||
        (subjectId === 'tiengviet' && [2, 3].includes(parent.grade)) || (subjectId === 'hdtn' && [2, 3].includes(parent.grade));
      if (!number || sessionOf(parent.title) || parent.ordinals.length || !subjectHasGroups ||
          (subjectId === 'tiengviet' && /\bdoc\s*:/u.test(fold(parent.title)))) {
        result.push(parent);
        continue;
      }
      const children = [];
      for (let j = i + 1; j < records.length && j <= i + 14; j++) {
        const child = records[j];
        const childNumber = numberedLesson(child.title);
        const childTitle = fold(child.title);
        if (child.phase !== parent.phase || (childNumber && childNumber !== number)) break;
        if (subjectId === 'hdtn' && !activity.test(childTitle)) break;
        if (subjectId === 'tiengviet' && !languageActivity.test(childTitle)) break;
        if (subjectId === 'toan' && child.supplementary && children.length) continue;
        if (subjectId === 'toan' && !childNumber && (/^bai tap\b/.test(childTitle) || !child.count)) break;
        if (subjectId === 'toan' && childNumber && !sessionOf(child.title) &&
            !(baseLesson(child.title) === baseLesson(parent.title) && /^tiet\s*\d+\s*\//.test(fold(child.duration)))) break;
        if (subjectId === 'toan' && parent.grade !== 2 && !childNumber) break;
        if (parent.grade === 2 && subjectId === 'toan' && children.reduce((sum, childIndex) => sum + records[childIndex].count, 0) >= parent.count) break;
        children.push(j);
        if (subjectId === 'hdtn' && children.length === 3) break;
      }
      if (!children.length || (subjectId === 'hdtn' && children.length !== 3)) {
        result.push(parent);
        continue;
      }
      if (subjectId === 'toan' && parent.grade === 3) {
        const seen = new Set();
        for (const j of children) {
          const session = sessionOf(records[j].title);
          if (session && seen.has(session)) records[j] = { ...records[j], duplicateSession: true, count: 0,
            adjustment: 'Tiết thành phần trùng số trong cùng một bài' };
          seen.add(session);
        }
      }
      const count = children.reduce((total, j) => total + records[j].count, 0);
      if (!count) {
        result.push(parent);
        continue;
      }
      for (const j of children) {
        records[j] = { ...records[j], parent: parent.title, parentCount: parent.count,
          topic: records[j].topic || parent.topic };
      }
      // Các dòng thành phần đã có số tiết riêng. Nếu ghi ít hơn tổng bài, giữ phần chênh ở đúng khoảng tuần gốc.
      const remainder = parent.count - count;
      const blanks = children.filter(j => !records[j].count && !records[j].duplicateSession);
      if (remainder === 0) for (const j of blanks) records[j] = { ...records[j], includedInParent: true,
        adjustment: 'Nội dung thành phần nằm trong thời lượng chung của bài' };
      if (remainder === 1 && blanks.length === 1) {
        const j = blanks[0];
        records[j] = { ...records[j], count: 1, adjustment: 'Thời lượng suy ra từ tổng tiết của bài' };
      } else if (remainder > 0) {
        result.push({ ...parent, count: remainder, parentCount: parent.count,
          adjustment: 'Phần thời lượng chưa ghi ở các tiết thành phần' });
      }
    }
    return result;
  }

  function normalizeKhdhCounts(records, section) {
    const adjusted = records.map(entry => {
      if (section.grade === 4 && section.subjectId === 'hdtn' &&
          /^hd (?:shdc|gdtcd|shl)\b/.test(fold(entry.title)) && entry.count === 3) {
        return { ...entry, count: 1, adjustment: 'Một hoạt động trong kế hoạch 3 tiết của tuần' };
      }
      return entry;
    });
    const result = [];
    for (let start = 0; start < adjusted.length;) {
      const first = adjusted[start];
      const identity = baseLesson(first.title);
      let end = start + 1;
      if (!first.ordinals.length && !first.parent && (numberedLesson(first.title) || first.count > 1)) {
        while (end < adjusted.length && !adjusted[end].ordinals.length && !adjusted[end].parent &&
          baseLesson(adjusted[end].title) === identity) end++;
      }
      const group = adjusted.slice(start, end);
      const distinctSessions = distinct(group.map(entry => sessionOf(entry.title)).filter(Boolean));
      const counts = distinct(group.map(entry => entry.count).filter(Boolean));
      const combined = counts.length === 1 ? counts[0] : 0;
      if (group.length > 1 && distinctSessions.length === group.length &&
          (counts.length <= 1 || Math.max(...counts) === group.length)) {
        for (const entry of group) result.push({ ...entry, count: 1,
          adjustment: entry.count !== 1 ? 'Một tiết thành phần theo tên bài và số thứ tự tiết' : entry.adjustment });
      } else if (group.length > 1 && !counts.length && group.every(entry => key(entry.title) === key(first.title) &&
          entry.weeks.join(',') === first.weeks.join(','))) {
        result.push({ ...first, adjustment: 'Nhiều dòng cùng tên và tuần, chưa ghi số tiết' });
      } else if (group.length > 1 && combined > 1) {
        const weeks = distinct(group.flatMap(entry => entry.weeks)).sort((a, b) => a - b);
        if (group.length === combined && group.every(entry => entry.weeks.length === 1)) {
          for (const entry of group) result.push({ ...entry, count: 1,
            adjustment: 'Một tiết thành phần của bài ' + combined + ' tiết' });
        } else if (group.every(entry => key(entry.title) === key(first.title))) {
          result.push({ ...first, weeks, count: combined,
            months: distinct(group.flatMap(entry => entry.months)),
            adjustment: 'Tổng thời lượng bài được lặp ở ' + group.length + ' dòng' });
        } else {
          result.push(...group);
        }
      } else {
        result.push(...group);
      }
      start = end;
    }
    return result;
  }


  function decodeText(buffer) {
    const data = new Uint8Array(buffer);
    if (!data.length) return '';
    if (data[0] === 0xff && data[1] === 0xfe) return new TextDecoder('utf-16le').decode(data);
    if (data[0] === 0xfe && data[1] === 0xff) return new TextDecoder('utf-16be').decode(data);
    const probe = data.slice(0, 256);
    const evenZeroes = probe.filter((byte, index) => byte === 0 && index % 2 === 0).length;
    const oddZeroes = probe.filter((byte, index) => byte === 0 && index % 2 === 1).length;
    if (oddZeroes > probe.length / 5 || evenZeroes > probe.length / 5) {
      return new TextDecoder(oddZeroes >= evenZeroes ? 'utf-16le' : 'utf-16be').decode(data);
    }
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(data);
    } catch {
      return new TextDecoder('windows-1258').decode(data);
    }
  }

  // PPCT và đánh giá thường xuyên dùng các mã môn riêng.
  const regularSubjectIds = {lsdl:'lichsuvadiali', hdtn:'hdtg', tienganh:'ngoaingu'};
  const yearKey = value => clean(value).replace(/\s*[-–—]\s*/g, '-');

  function read(text, context) {
    const sections = readKhdh({text, label:context.source});
    if (!sections?.length) {
      throw new Error('Tệp TXT chưa có cấu trúc KHDH. Cần tiêu đề MÔN … - KHỐI … và các dòng Bài học / Tiết dạy như tệp mẫu.');
    }
    const records = [];
    const skipped = new Set();
    for (const block of sections) {
      const supportedId = regularSubjectIds[block.subjectId] || block.subjectId;
      const subject = context.subjects.find(item => item.id === supportedId && item.grades.includes(block.grade));
      const entries = normalizeKhdhCounts(assignKhdhParents(
        block.records.flatMap(record => expandKhdhRecord(block, record)), block.subjectId
      ), block);
      const schoolYear = block.schoolYear && yearKey(context.schoolYear) !== block.schoolYear
        ? block.schoolYear : context.schoolYear;
      let topic = '';
      for (const entry of entries) {
        if (entry.duplicateSession) continue;
        const weeks = entry.weeks;
        if (!subject) {
          skipped.add(block.subject);
          continue;
        }
        if (entry.topic) topic = entry.topic;
        const ordinals = entry.ordinals;
        const contiguous = ordinals.length && ordinals.at(-1) - ordinals[0] + 1 === ordinals.length;
        const title = entry.parent && /^(?:luyen tap|thuc hanh|on tap)$/.test(fold(entry.title))
          ? entry.title + ' — ' + entry.parent : entry.title;
        const record = root.KHDHStructured.normalizeRecord({
          grade:block.grade, subjectId:subject.id, schoolYear, topic, lessonName:title,
          periods:entry.count || null, periodStart:contiguous ? ordinals[0] : null,
          periodEnd:contiguous ? ordinals.at(-1) : null,
          weekStart:weeks[0], weekEnd:weeks.at(-1), explicitMonths:entry.months, focus:entry.focus,
          scheduleWarning:entry.adjustment || (entry.includedInParent ? 'Tiết này nằm trong thời lượng chung của bài.' : '')
        }, context);
        if (record) records.push({...record, txtCalendar:block.calendar, sourceWeeks:weeks});
      }
      if (!entries.length) skipped.add(block.subject);
    }
    if (!records.length) throw new Error('Tệp TXT chưa có bài học thuộc các môn đánh giá thường xuyên.');
    return { records, skipped:[...skipped] };
  }

  function withReferenceMonths(records, documents) {
    const calendars = new Map();
    const relevant = new Set(records.map(record => record.txtCalendar).filter(Boolean));
    if (!relevant.size) return records;
    for (const doc of Object.values(documents)) {
      for (const row of doc.records || []) {
        if (!relevant.has(row.txtCalendar) || row.sourceWeeks?.length !== 1 || !row.explicitMonths?.length) continue;
        const key = row.txtCalendar + '|' + row.sourceWeeks[0];
        calendars.set(key, distinct([...(calendars.get(key) || []), ...row.explicitMonths]));
      }
    }
    return records.map(record => {
      if (!record.txtCalendar || record.explicitMonths?.length || record.startDate || !record.sourceWeeks?.length) {
        return record;
      }
      const monthSets = record.sourceWeeks.map(week => calendars.get(record.txtCalendar + '|' + week));
      // Không suy tháng của một khoảng tuần từ một phần của khoảng đó.
      if (monthSets.some(months => !Array.isArray(months) || !months.length)) return record;
      return {...record, explicitMonths:distinct(monthSets.flat()), txtReferenceMonths:true};
    });
  }

  root.KHDHTxt = {read, decodeText, withReferenceMonths};
})(globalThis);
