<template>
  <el-dialog :model-value="visible" title="资产成员" width="480px" @update:model-value="emit('update:visible', $event)">
    <p class="hint">账本成员默认就在这份名单里，名字跟随昵称，不能在这里改或隐藏。没有账号的家人可以另外添加。自定义成员名下还有资产时不能隐藏；隐藏后名字离开名单，也不再计入家庭合计。退出账本后，对应的资产和盘点会先藏起来，再次加入时恢复。</p>
    <div class="member-add">
      <el-input :model-value="draftName" maxlength="64" placeholder="没有登录账号的家人也可以添加" @update:model-value="emit('update:draftName', $event)" @keyup.enter="emit('create')" />
      <el-button type="primary" :loading="saving" @click="emit('create')">添加</el-button>
    </div>
    <div v-for="member in members" :key="member.id" class="member-row">
      <el-input
        v-if="!member.linked"
        :model-value="draftOf(member)"
        maxlength="64"
        @update:model-value="(value: string) => emit('draft', member.id, value)"
        @change="(value: string) => emit('rename', member, value)"
      />
      <span v-else class="linked-name">{{ member.name }}</span>
      <el-button v-if="!member.linked" @click="emit('hide', member)">隐藏</el-button>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
import type { AssetMember } from '../type'

defineProps<{
  visible: boolean
  members: AssetMember[]
  draftName: string
  saving: boolean
  draftOf: (member: AssetMember) => string
}>()

const emit = defineEmits<{
  'update:visible': [value: boolean]
  'update:draftName': [value: string]
  create: []
  rename: [member: AssetMember, name: string]
  hide: [member: AssetMember]
  draft: [id: string, value: string]
}>()
</script>

<style scoped lang="scss">
.hint {
  font-size: 12px;
  color: var(--ledger-faint);
  margin-top: 4px;
}

.member-add,
.member-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;

  .el-input,
  .linked-name {
    flex: 1;
  }
}
</style>
