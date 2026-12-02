const crypto = require('node:crypto');

function applyCaesar(text, shift) {
  const normShift = ((Number(shift) || 0) % 26 + 26) % 26;
  return String(text).replace(/[A-Z]/gi, (ch) => {
    const base = ch >= 'a' && ch <= 'z' ? 97 : 65;
    return String.fromCharCode(((ch.charCodeAt(0) - base + normShift) % 26) + base);
  });
}

function applyAtbash(text) {
  return String(text).replace(/[A-Z]/gi, (ch) => {
    const base = ch >= 'a' && ch <= 'z' ? 97 : 65;
    return String.fromCharCode(base + 25 - (ch.charCodeAt(0) - base));
  });
}

function applyVigenere(text, key) {
  const cleanKey = String(key || 'KEY')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
  if (!cleanKey) return text;
  let ki = 0;
  return String(text).replace(/[A-Z]/gi, (ch) => {
    const base = ch >= 'a' && ch <= 'z' ? 97 : 65;
    const shift = cleanKey.charCodeAt(ki % cleanKey.length) - 65;
    ki += 1;
    return String.fromCharCode(((ch.charCodeAt(0) - base + shift) % 26) + base);
  });
}

function applyRailFence(text, rails = 2) {
  const numRails = Math.max(2, Number(rails) || 2);
  const buckets = Array.from({ length: numRails }, () => '');
  let rail = 0;
  let dir = 1;
  for (const ch of String(text)) {
    buckets[rail] += ch;
    if (rail === 0) dir = 1;
    else if (rail === numRails - 1) dir = -1;
    rail += dir;
  }
  return buckets.join('');
}

function applyBossLayer(text, layer) {
  if (!layer || !layer.type) return text;
  switch (layer.type) {
    case 'caesar':
      return applyCaesar(text, layer.shift ?? -3);
    case 'rot13':
      return applyCaesar(text, 13);
    case 'atbash':
      return applyAtbash(text);
    case 'reverse':
      return String(text).split('').reverse().join('');
    case 'vigenere':
      return applyVigenere(text, layer.key || 'SRCAS');
    case 'railfence':
      return applyRailFence(text, layer.rails || 2);
    case 'base64':
      return Buffer.from(String(text), 'utf8').toString('base64');
    case 'hex':
      return Buffer.from(String(text), 'utf8').toString('hex').toUpperCase();
    default:
      return text;
  }
}

/**
 * Encrypt plaintext through an ordered list of cipher layers for configurable
 * multi-layer challenges (such as LEVEL 10 – OPERATION COLD CIPHER).
 */
function encryptBossPipeline(plaintext, layers = []) {
  return (Array.isArray(layers) ? layers : []).reduce(
    (acc, layer) => applyBossLayer(acc, layer),
    String(plaintext || '')
  );
}

const CHALLENGES = [
  {
    id: 1,
    code: 'LEVEL 01',
    title: 'THE FIRST SHIFT',
    difficulty: 'EASY',
    cipher: 'Caesar Cipher',
    points: 100,
    maxHints: 3,
    penaltyPerHint: 10,
    description:
      'An intercepted transmission has been discovered. Decode the message to identify its hidden word.',
    ciphertext: 'KHOOR',
    cipherInfo: 'Monoalphabetic Caesar shift (+3). Shift each letter 3 positions backward.',
    hint: 'Every letter has been shifted 3 positions forward.',
    hints: [
      'This is a substitution cipher.',
      'Each letter moves forward by three positions.',
      'Reverse the shift to recover the original word.',
    ],
    answer: 'HELLO',
    layers: [{ type: 'caesar', shift: 3 }],
  },
  {
    id: 2,
    code: 'LEVEL 02',
    title: 'MIRROR IDENTITY',
    difficulty: 'EASY',
    cipher: 'Atbash Cipher',
    points: 100,
    maxHints: 3,
    penaltyPerHint: 10,
    description:
      "A mysterious mirrored alphabet has been used to conceal an agent's identity.",
    ciphertext: 'GSV ZTVMG',
    cipherInfo: 'Atbash substitution: A ↔ Z, B ↔ Y, C ↔ X, ..., M ↔ N.',
    hint: 'A becomes Z, B becomes Y, and so on.',
    hints: [
      'The alphabet is reversed.',
      'A corresponds to Z and B corresponds to Y.',
      'Apply the reverse alphabet mapping to every letter.',
    ],
    answer: 'THE AGENT',
    layers: [{ type: 'atbash' }],
  },
  {
    id: 3,
    code: 'LEVEL 03',
    title: 'THE ROTATION',
    difficulty: 'EASY',
    cipher: 'ROT13',
    points: 100,
    maxHints: 3,
    penaltyPerHint: 10,
    description:
      'A secret keyword has been hidden using a rotational substitution technique.',
    ciphertext: 'FRPERG',
    cipherInfo: 'ROT13 rotates every letter by 13 positions across A–Z.',
    hint: 'Rotate every letter by 13 positions.',
    hints: [
      'This cipher uses a fixed rotation.',
      'The rotation value is 13.',
      'Each letter maps to the letter 13 positions away.',
    ],
    answer: 'SECRET',
    layers: [{ type: 'rot13' }],
  },
  {
    id: 4,
    code: 'LEVEL 04',
    title: 'SIGNAL FROM THE PAST',
    difficulty: 'EASY',
    cipher: 'Morse Code',
    points: 100,
    maxHints: 3,
    penaltyPerHint: 10,
    description:
      'An emergency transmission has been intercepted. Decode the signal.',
    ciphertext: '... --- ...',
    cipherInfo: 'International Morse Code. Spaces separate letters.',
    hint: 'Dots and dashes represent letters.',
    hints: [
      'The message uses dots and dashes.',
      'Each group represents one letter.',
      'Decode the groups using a Morse code chart.',
    ],
    answer: 'SOS',
    layers: [],
  },
  {
    id: 5,
    code: 'LEVEL 05',
    title: 'BINARY BREACH',
    difficulty: 'MEDIUM',
    cipher: 'Binary to ASCII',
    points: 200,
    maxHints: 3,
    penaltyPerHint: 25,
    description:
      'A digital transmission has been converted into binary. Recover its original text.',
    ciphertext: '01000011 01011001 01000010 01000101 01010010',
    cipherInfo: '8-bit binary ASCII encoding. Convert each byte to its ASCII character.',
    hint: 'Convert each 8-bit binary group into an ASCII character.',
    hints: [
      'The message is written in binary.',
      'Separate the message into 8-bit groups.',
      'Convert each binary group into its ASCII character.',
    ],
    answer: 'CYBER',
    layers: [],
  },
  {
    id: 6,
    code: 'LEVEL 06',
    title: 'NUMERIC SHADOW',
    difficulty: 'MEDIUM',
    cipher: 'A1Z26 Cipher',
    points: 200,
    maxHints: 3,
    penaltyPerHint: 25,
    description:
      'An intercepted numeric sequence contains a hidden intelligence keyword.',
    ciphertext: '3-18-25-16-20-15',
    cipherInfo: 'A1Z26 substitution (A = 1, B = 2, ..., Z = 26). Hyphens separate letters.',
    hint: 'A = 1, B = 2, C = 3.',
    hints: [
      'The numbers represent alphabet positions.',
      'A = 1 and Z = 26.',
      'Replace every number with its corresponding alphabet letter.',
    ],
    answer: 'CRYPTO',
    layers: [],
  },
  {
    id: 7,
    code: 'LEVEL 07',
    title: 'THE KEYWORD',
    difficulty: 'MEDIUM',
    cipher: 'Vigenère Cipher',
    points: 200,
    maxHints: 3,
    penaltyPerHint: 25,
    description:
      'A keyword-based encryption method has protected this transmission. Use the supplied key to decrypt it.',
    ciphertext: 'RIJVS',
    cipherInfo: 'Vigenère polyalphabetic cipher using repeating key "KEY".',
    hint: 'The encryption key is KEY.',
    hints: [
      'This is a polyalphabetic substitution cipher.',
      'The encryption key is KEY.',
      'Repeat the key across the ciphertext and reverse the Vigenère shifts.',
    ],
    answer: 'HELLO',
    layers: [{ type: 'vigenere', key: 'KEY' }],
  },
  {
    id: 8,
    code: 'LEVEL 08',
    title: 'DOUBLE AGENT',
    difficulty: 'HARD',
    cipher: 'Double Encryption (Caesar + Atbash)',
    points: 300,
    maxHints: 3,
    penaltyPerHint: 50,
    description:
      'An intercepted message has been encrypted twice. Reverse both encryption layers in the correct order.',
    ciphertext: 'SRXLKRZI',
    cipherInfo: 'Double layer: Caesar shift (+3) followed by Atbash substitution.',
    hint: 'First reverse the Atbash transformation, then reverse the Caesar shift of 3.',
    hints: [
      'The message has two encryption layers.',
      'Reverse the Atbash transformation first.',
      'Apply the reverse Caesar shift of three positions next.',
    ],
    answer: 'ENCRYPT',
    layers: [{ type: 'caesar', shift: 3 }, { type: 'atbash' }],
  },
  {
    id: 9,
    code: 'LEVEL 09',
    title: 'THE MATRIX VAULT',
    difficulty: 'HARD',
    cipher: 'Rail Fence Cipher – 2 Rails',
    points: 300,
    maxHints: 3,
    penaltyPerHint: 50,
    description:
      'A message has been scrambled using a rail-based transposition method. Restore the original sequence.',
    ciphertext: 'HLOEL',
    cipherInfo: '2-rail zigzag Rail Fence transposition.',
    hint: 'The original message was arranged in a zigzag pattern using two rails.',
    hints: [
      'This is a transposition cipher.',
      'The original text uses two rails.',
      'Reconstruct the zigzag sequence to recover the message.',
    ],
    answer: 'HELLO',
    layers: [{ type: 'railfence', rails: 2 }],
  },
  {
    id: 10,
    code: 'LEVEL 10',
    title: 'OPERATION COLD CIPHER',
    difficulty: 'FINAL BOSS',
    cipher: 'Multi-layer Encryption',
    points: 500,
    maxHints: 1,
    penaltyPerHint: 200,
    description:
      'This is the final intercepted transmission. Recover the complete intelligence message to finish Operation COLD CIPHER.',
    ciphertext: 'QEB NRFZH YOLTK CLU',
    cipherInfo:
      'Multi-layer encryption pipeline. Initial demonstration uses Caesar (-3); additional layers can be appended by competition control.',
    hint: 'The intercepted message uses a Caesar cipher with a shift of three.',
    hints: ['The intercepted message uses a Caesar cipher with a shift of three.'],
    answer: 'THE QUICK BROWN FOX',
    layers: [{ type: 'caesar', shift: -3 }],
  },
];

function normalizeAnswer(raw) {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

function sha256Buffer(value) {
  return crypto.createHash('sha256').update(value).digest();
}

function verifyChallengeAnswer(challenge, candidate) {
  if (!challenge) return false;
  const normalizedCandidate = normalizeAnswer(candidate);
  const normalizedExpected = normalizeAnswer(challenge.answer);
  if (!normalizedCandidate) return false;
  return crypto.timingSafeEqual(
    sha256Buffer(normalizedCandidate),
    sha256Buffer(normalizedExpected)
  );
}

function computeChallengeStatuses(solvedMap, challengeList = CHALLENGES) {
  let previousSolved = true;
  return challengeList.map((challenge) => {
    const solveRecord = solvedMap.get(challenge.id) || null;
    const lockMode = challenge.lockMode || 'auto';
    let status = 'locked';

    if (solveRecord) {
      status = lockMode === 'locked' ? 'locked' : 'completed';
      previousSolved = true;
    } else if (lockMode === 'locked') {
      status = 'locked';
      previousSolved = false;
    } else if (lockMode === 'unlocked') {
      status = 'available';
      previousSolved = false;
    } else if (previousSolved) {
      status = 'available';
      previousSolved = false;
    } else {
      status = 'locked';
      previousSolved = false;
    }

    return {
      id: challenge.id,
      code: challenge.code,
      title: challenge.title,
      difficulty: challenge.difficulty,
      cipher: challenge.cipher,
      points: challenge.points,
      status,
      lockMode,
      solvedAt: solveRecord ? solveRecord.solvedAt : null,
      pointsAwarded: solveRecord ? solveRecord.pointsAwarded : 0,
    };
  });
}

function toPublicChallengeDetail(challenge, status, solveRecord = null, hintMeta = null) {
  const maxHints = Number(challenge.max_hints ?? challenge.maxHints ?? 3);
  const penaltyPerHint = Number(challenge.penalty_per_hint ?? challenge.penaltyPerHint ?? 10);
  const defaultRemaining = Math.max(0, challenge.points - penaltyPerHint);

  return {
    id: challenge.id,
    code: challenge.code,
    title: challenge.title,
    difficulty: challenge.difficulty,
    cipher: challenge.cipher,
    points: challenge.points,
    status,
    solvedAt: solveRecord ? solveRecord.solvedAt : null,
    pointsAwarded: solveRecord ? solveRecord.pointsAwarded : 0,
    description: challenge.description,
    ciphertext: challenge.ciphertext,
    cipherInfo: challenge.cipherInfo,
    maxHints,
    penaltyPerHint,
    hintsCount: hintMeta ? hintMeta.hintsCount : maxHints,
    unlockedHints: hintMeta ? hintMeta.unlockedHints : [],
    unlockedHintsCount: hintMeta ? hintMeta.unlockedCount : 0,
    currentPossibleReward: hintMeta ? hintMeta.currentPossibleReward : challenge.points,
    nextHintIndex: hintMeta ? hintMeta.nextHintIndex : (maxHints > 0 ? 1 : null),
    nextHintPenalty: hintMeta ? hintMeta.nextHintPenalty : penaltyPerHint,
    remainingRewardAfterNext: hintMeta ? hintMeta.remainingRewardAfterNext : defaultRemaining,
    allHintsUnlocked: hintMeta ? hintMeta.allHintsUnlocked : false,
  };
}

module.exports = {
  CHALLENGES,
  TOTAL_CHALLENGES: CHALLENGES.length,
  normalizeAnswer,
  verifyChallengeAnswer,
  computeChallengeStatuses,
  toPublicChallengeDetail,
  applyBossLayer,
  encryptBossPipeline,
};
