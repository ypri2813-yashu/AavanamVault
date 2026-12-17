const SYNONYM_GROUPS = [
  ['aadhar', 'aadhaar', 'adhar', 'adhaar', 'uid', 'uidai'],
  ['pan', 'pancard', 'tax'],
  ['licence', 'license', 'driving', 'dl'],
  ['voter', 'epic', 'election'],
  ['ration', 'smartcard', 'food'],
  ['property', 'deed', 'house', 'land', 'patta'],
  ['education', 'educational', 'marksheet', 'degree', 'school', 'college', 'certificate'],
  ['birth', 'dob'],
  ['passport', 'travel'],
  ['father', 'dad', 'papa'],
  ['mother', 'mom', 'mama'],
];

function expandSearchTokens(rawQuery) {
  const words = rawQuery
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(
      (w) =>
        w.length > 1 &&
        !['show', 'find', 'get', 'the', 'my', 'for', 'card', 'document', 'documents'].includes(w),
    );

  const expanded = new Set(words);
  for (const word of words) {
    for (const group of SYNONYM_GROUPS) {
      if (group.some((term) => term.includes(word) || word.includes(term))) {
        group.forEach((term) => expanded.add(term));
      }
    }
  }
  return Array.from(expanded);
}

/**
 * Instant synonym-tolerant search across all family members and their documents.
 * Typing "aadhar" immediately fetches every family member's Aadhaar card.
 */
export function smartDocumentSearch(query, documents, members) {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return documents;

  const memberById = new Map(members.map((m) => [m.id, m]));
  const tokens = expandSearchTokens(trimmed);
  const effectiveTokens = tokens.length > 0 ? tokens : [trimmed];

  const scored = documents
    .map((doc) => {
      const member = memberById.get(doc.memberId);
      const categoryLower = doc.category.toLowerCase();
      const nameLower = doc.name.toLowerCase();
      const memberLower = `${member?.name || ''} ${member?.relation || ''}`.toLowerCase();
      const haystack = [
        nameLower,
        categoryLower,
        doc.description,
        doc.fileName,
        doc.documentNumber || '',
        memberLower,
      ]
        .join(' ')
        .toLowerCase();

      let score = 0;
      for (const token of effectiveTokens) {
        if (categoryLower.includes(token)) score += 4;
        if (nameLower.includes(token)) score += 3;
        if (memberLower.includes(token)) score += 3;
        if (haystack.includes(token)) score += 1;
      }

      return { doc, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.map((item) => item.doc);
}
