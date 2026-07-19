// Branded id types keep the region hierarchy honest at zero runtime cost.
export type Brand<T, B extends string> = T & { readonly __brand: B };

export type SessionId = Brand<string, 'SessionId'>;
export type RealmId = Brand<string, 'RealmId'>;
export type PlaceId = Brand<string, 'PlaceId'>;
export type RoomId = Brand<string, 'RoomId'>;
export type InstanceId = Brand<string, 'InstanceId'>;

export const asSessionId = (s: string): SessionId => s as SessionId;
export const asRealmId = (s: string): RealmId => s as RealmId;
export const asPlaceId = (s: string): PlaceId => s as PlaceId;
export const asRoomId = (s: string): RoomId => s as RoomId;
export const asInstanceId = (s: string): InstanceId => s as InstanceId;
