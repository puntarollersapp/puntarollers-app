export function isOwner2027Layout(verifiedOwner, params) {
  return verifiedOwner === true && params.get('vista') !== 'clasica'
}
