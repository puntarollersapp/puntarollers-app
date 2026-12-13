// This is a product/UI distinction, not authorization. The preview's owner gate is separate.
// A narrow desktop window must not open Clips; phone rotation must not hide them.
export function isRollerClipsPhone(device=globalThis.navigator){
 const ua=device?.userAgent||''
 if(/iPad|Tablet/i.test(ua))return false
 if(typeof device?.userAgentData?.mobile==='boolean')return device.userAgentData.mobile
 return /iPhone|iPod|Windows Phone|Android.*Mobile/i.test(ua)
}
