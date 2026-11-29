<template>
  <div class="plan-module">
    <!-- 新增弹窗按钮 -->
    <div class="tool-container">
      <el-popover v-model:visible="addVisible" placement="right-start" :width="240" trigger="click" @before-enter="reset">
        <template #reference>
          <div class="item">新增</div>
        </template>
        <el-form :model="info" ref="$addForm" :rules="rules" class="form-container" labelPosition="top">
          <el-form-item prop="title" required size="small" label="标题">
            <el-input v-model="info.title" clearable placeholder="请输入"></el-input>
          </el-form-item>
          <el-form-item prop="context" required size="small" label="内容">
            <el-input v-model="info.context" clearable placeholder="请输入"></el-input>
          </el-form-item>
          <el-form-item prop="priority" required size="small" label="优先级">
            <!-- 下拉挂在弹层内部，避免点选项被当成外部点击而关闭弹窗 -->
            <el-select style="width: 100%" v-model="info.priority" placeholder="请选择" :teleported="false">
              <el-option label="高" :value="1"></el-option>
              <el-option label="中" :value="2"></el-option>
              <el-option label="低" :value="3"></el-option>
            </el-select>
          </el-form-item>
          <el-form-item class="form-item" size="small">
            <el-button type="primary" :disabled="btnLoading" @click="submitAdd">保存</el-button>
          </el-form-item>
        </el-form>
      </el-popover>
    </div>
    <!-- 计划列表 -->
    <div class="priority-box" v-for="(plans, index) in planList" :key="index">
      <div class="priority-text" :style="{ backgroundColor: priorityMap[index + 1].color }">{{ priorityMap[index + 1].text }}优先级</div>
      <div class="priority-list">
        <div class="plan-item" v-for="(item, index) in plans" :key="index">
          <div class="title">{{ item.title }}</div>
          <div class="context">{{ item.context }}</div>
          <div class="operate">
            <el-button size="small" type="primary" :icon="Edit" circle @click="showEdit(item)"></el-button>
            <el-button size="small" type="danger" :icon="Delete" circle @click="showDelete(item.id)"></el-button>
          </div>
        </div>
      </div>
    </div>
    <!-- 编辑预算弹窗 -->
    <el-dialog title="编辑预算" width="300px" class="edit-plan-dialog" v-model="editDialog">
      <el-form :model="editInfo" ref="$editForm" :rules="rules" class="form-container" labelPosition="top">
        <el-form-item prop="title" required size="small" label="标题">
          <el-input v-model="editInfo.title" clearable placeholder="请输入"></el-input>
        </el-form-item>
        <el-form-item prop="context" required size="small" label="内容">
          <el-input v-model="editInfo.context" clearable placeholder="请输入"></el-input>
        </el-form-item>
        <el-form-item prop="priority" required size="small" label="优先级">
          <el-select style="width: 100%" v-model="editInfo.priority" placeholder="请选择">
            <el-option label="高" :value="1"></el-option>
            <el-option label="中" :value="2"></el-option>
            <el-option label="低" :value="3"></el-option>
          </el-select>
        </el-form-item>
        <el-form-item class="form-item" size="small">
          <el-button type="primary" :disabled="editLoading" @click="submitEdit">保存</el-button>
          <el-button size="small" :disabled="editLoading" @click="editDialog = false">取消</el-button>
        </el-form-item>
      </el-form>
    </el-dialog>
    <!-- 删除弹窗 -->
    <el-dialog title="您确定要删除吗？" width="380px" class="delete-budget-dialog" v-model="deleteDialog">
      <div class="hint">删除后数据将无法恢复</div>
      <template #footer>
        <div class="dialog-footer">
          <el-button size="small" :loading="btnLoading" type="primary" @click="submitDelete">确定</el-button>
          <el-button size="small" :disabled="btnLoading" @click="deleteDialog = false">取消</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { Delete, Edit } from '@element-plus/icons-vue'
import { useList } from './hooks/use-list'
import { useAddInfo } from './hooks/use-add-info'
import { useEditInfo } from './hooks/use-edit-info'
import { useDeleteInfo } from './hooks/use-delete-info'

const { getList, planList } = useList()
const { $addForm, info, btnLoading, addVisible, reset, submitAdd } = useAddInfo(getList)
const { editDialog, $editForm, editInfo, btnLoading: editLoading, showEdit, submitEdit } = useEditInfo(getList)
const { deleteDialog, showDelete, submitDelete } = useDeleteInfo(getList)

const priorityMap: any = {
  1: { text: '高', color: '#c2413a' },
  2: { text: '中', color: '#c4893a' },
  3: { text: '低', color: '#1f6f5b' },
}

const rules = {
  title: [{ required: true, message: '请输入标题', trigger: 'change' }],
  context: [{ required: true, message: '请输入内容', trigger: 'change' }],
}
</script>

<style scoped lang="scss">
.plan-module {
  flex: 1;
  min-height: 0;
  width: 100%;
  padding: 20px;
  display: flex;
  overflow: auto;
  .priority-box {
    flex: 1;
    min-width: 0;
    height: 100%;
    & + .priority-box {
      margin-left: 12px;
    }
    .priority-text {
      width: 72px;
      height: 26px;
      margin-left: 10px;
      border-radius: 8px;
      color: #fff;
      font-size: 12px;
      font-weight: 600;
      line-height: 26px;
      text-align: center;
    }
    .priority-list {
      display: flex;
      width: 100%;
      height: calc(100% - 26px);
      flex-wrap: wrap;
      align-content: flex-start;
      overflow: auto;
      .plan-item {
        width: 160px;
        height: 156px;
        margin: 10px;
        padding: 14px;
        display: flex;
        flex-direction: column;
        border: 1px solid var(--ledger-line);
        border-radius: 12px;
        background: var(--ledger-surface);
        &:hover {
          border-color: #b7d4c8;
        }
        .title {
          width: 100%;
          height: 22px;
          color: var(--ledger-ink);
          font-size: 15px;
          font-weight: 650;
          line-height: 22px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .context {
          flex: 1;
          min-height: 0;
          margin: 8px 0 10px;
          color: var(--ledger-muted);
          font-size: 12px;
          line-height: 18px;
          overflow: auto;
        }
        .priority {
          margin: 15px 0;
          height: 20px;
          line-height: 20px;
          .text {
            display: inline-block;
            width: 40px;
            height: 100%;
            font-weight: bold;
            text-align: center;
            color: #fff;
            border-radius: 4px;
          }
        }
        .operate {
          text-align: center;
        }
      }
    }
  }
  .tool-container {
    flex: 0 0 50px;
    width: 50px;
    margin-right: 12px;
    overflow: hidden;
    .item {
      width: 100%;
      height: 40px;
      padding: 0 8px;
      border: 0;
      border-radius: 8px;
      background: var(--ledger-accent);
      color: #fff;
      font-size: 13px;
      font-weight: 600;
      line-height: 40px;
      text-align: center;
      cursor: pointer;
      &:hover {
        background: #195949;
      }
      & + .item {
        margin-top: 5px;
      }
    }
  }
}
.hint {
  color: var(--ledger-muted);
  font-size: 13px;
  line-height: 1.5;
}
</style>
<style lang="scss">
.edit-plan-dialog {
  .el-dialog__body {
    padding-top: 0;
    padding-bottom: 1px;
  }
}
</style>
