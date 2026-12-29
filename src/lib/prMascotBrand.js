import image from '../assets/mascot/rolli-coast.webp'
import greet from '../assets/mascot/rolli-greet.webp'
import think from '../assets/mascot/rolli-think.webp'
import found from '../assets/mascot/rolli-found.webp'
import {mascotPose} from './prMascotPose.js'
// Selected original character, with matching illustrated poses. Search and
// account permissions remain independent of artwork/name.
export const PR_MASCOT=Object.freeze({
 name:'Rollie',image,alt:'Rollie, el lobo marino patinador de Punta Rollers',path:'/app/rollie',
 poses:Object.freeze({idle:image,greet,think,found})
})
export const getMascotImage=state=>PR_MASCOT.poses[mascotPose(state)]
