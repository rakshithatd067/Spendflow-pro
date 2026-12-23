class Node { constructor(data){ this.data=data; this.prev=null; this.next=null; } }
class DoublyLinkedList {
  constructor(items=[]){ this.head=this.tail=null; this.size=0; items.forEach(x=>this.insertAt(this.size,x)); }
  nodeAt(i){ let n=this.head; while(n&&i--) n=n.next; return n; }
  insertAt(i,data){
    const node=new Node(data), after=i>=this.size?null:this.nodeAt(i), before=after?after.prev:this.tail;
    node.prev=before; node.next=after;
    before?before.next=node:this.head=node;
    after?after.prev=node:this.tail=node;
    this.size++; return node;
  }
  remove(node){
    node.prev?node.prev.next=node.next:this.head=node.next;
    node.next?node.next.prev=node.prev:this.tail=node.prev;
    this.size--;
  }
  find(fn){ for(let n=this.head;n;n=n.next) if(fn(n.data)) return n; return null; }
  reverse(){ let n=this.head; while(n){ [n.prev,n.next]=[n.next,n.prev]; n=n.prev; } [this.head,this.tail]=[this.tail,this.head]; }
  toArray(){ const a=[]; for(let n=this.head;n;n=n.next) a.push(n.data); return a; }
}
