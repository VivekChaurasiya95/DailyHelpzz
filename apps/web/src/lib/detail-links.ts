export function familyMemberUrl(id: string) {
  return `/family/member/?id=${encodeURIComponent(id)}`;
}

export function requestDetailUrl(id: string) {
  return `/requests/detail/?id=${encodeURIComponent(id)}`;
}
