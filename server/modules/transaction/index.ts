import router from './router'
export default router
export {
  BELONG_NAME_SEPARATOR,
  PUBLIC_BELONG_NAME,
  isPublicBelong,
  isMultiBelong,
  splitBelongIds,
  sameBelongIds,
  loadOrderedMembers,
  resolveBelongUsers,
  buildBelongWhere,
  toBelongResponse
} from './belong-users'
