// Every region-hierarchy entity (Realm, Place, Room — nominally Server) is a typed, tagged
// Node, enabling filtering at any scope and per-type contracts (design §4).
export interface Node<Type extends string = string> {
  id: string;
  type: Type;
  tags: string[];
}
