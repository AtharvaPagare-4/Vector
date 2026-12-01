export function assertSameOwner(
  resourceUserId: number | null | undefined,
  actorId: number
): void {
  if (resourceUserId == null || resourceUserId !== actorId) {
    throw new Error('Not found');
  }
}

export function readBearerToken(header: string | undefined): string | null {
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}
