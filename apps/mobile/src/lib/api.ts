// The one door to the server. In M2 it leads to the samples. In M3 it becomes requests to the SIMrayu API, and no screen has to change.
export { server as api } from '@/sample/server';
export { ApiError, messageOf } from '@simrayu/shop';
