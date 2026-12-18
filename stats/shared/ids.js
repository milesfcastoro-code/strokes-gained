export const isId = (kind, id) => typeof id === 'string' && new RegExp(`^${kind}-[a-z0-9-]{1,60}$`).test(id);
