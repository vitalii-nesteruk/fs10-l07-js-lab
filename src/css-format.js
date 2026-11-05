// Не розділяємо ; та дужки всередині рядків, коментарів і url()/функцій.
export function formatCss(source){
  const lines=[];let buffer='',depth=0,quote='',parens=0,comment=false;
  const flush=()=>{const value=buffer.trim();if(value)lines.push('  '.repeat(Math.max(0,depth))+value);buffer='';};
  for(let i=0;i<source.length;i++){
    const c=source[i],next=source[i+1];
    if(comment){buffer+=c;if(c==='*'&&next==='/'){buffer+='/';i++;comment=false;}continue;}
    if(quote){buffer+=c;if(c==='\\'&&next){buffer+=next;i++;}else if(c===quote)quote='';continue;}
    if(c==='/'&&next==='*'){if(!buffer.trim())flush();buffer+='/*';i++;comment=true;continue;}
    if(c==='"'||c==="'"){quote=c;buffer+=c;continue;}
    if(c==='('||c==='[')parens++;
    if(c===')'||c===']')parens=Math.max(0,parens-1);
    if(!parens&&c==='{'){buffer=buffer.trimEnd()+' {';flush();depth++;continue;}
    if(!parens&&c==='}'){flush();depth=Math.max(0,depth-1);buffer='}';flush();if(!depth)lines.push('');continue;}
    if(!parens&&c===';'){buffer+=';';flush();continue;}
    if(/\s/.test(c)){if(buffer&&!/\s$/.test(buffer))buffer+=' ';if(buffer.trim().endsWith('*/'))flush();}
    else buffer+=c;
  }
  flush();return lines.join('\n').trim()+'\n';
}
