// Decorative state only: no artificial delay or change to search results.
export function mascotPose({greeting=false,query='',editing=false,resultCount=0}={}){
 if(greeting)return 'greet'
 if(String(query).trim())return resultCount>0&&!editing?'found':'think'
 return editing?'think':'idle'
}
