<template>
  <div class="budget-container">
    <div class="budget-overview-container">
      <div class="total">
        <div class="label">年度预算</div>
        <div class="num">{{ totalBudget }}</div>
      </div>
      <div class="total is-expense">
        <div class="label">年度支出</div>
        <div class="num">{{ totalCost }}</div>
      </div>
      <div id="budgetStatistics" class="budget-overview"></div>
      <div class="add-data-container">
        <div class="title">新增预算</div>
        <el-form :model="addInformation" ref="$addForm" :rules="rules" class="form-container" labelPosition="top">
          <el-form-item prop="costTypeId" required size="small" label="支出类型">
            <el-select style="width: 100%" v-model="addInformation.costTypeId" filterable placeholder="请选择" clearable>
              <template v-for="(item, index) in costTypes" :key="item + '_' + index">
                <el-option v-if="!item?.hidden" :label="item.name" :value="item.id"></el-option>
              </template>
            </el-select>
          </el-form-item>
          <el-form-item prop="money" required size="small" label="金额">
            <el-input-number v-model="addInformation.money" :controls="false" :precision="2" :step="0.01" :min="0" placeholder="请输入" />
          </el-form-item>
          <el-form-item class="form-item" size="small">
            <el-button type="primary" :disabled="btnLoading" @click="addBudget">保存</el-button>
          </el-form-item>
        </el-form>
      </div>
    </div>
    <div class="budget-list-cards">
      <div class="budget-list-card-item" v-for="(item, index) in budgetDetails" :key="item.costTypeId + index" @click="jumpRecord(item)">
        <div class="type">{{ item.costTypeName }}</div>
        <div class="tips">预算：{{ item.budget }}</div>
        <div class="line budget"></div>
        <div class="tips">花费：{{ item.cost }}</div>
        <div class="line cost">
          <div
            :style="{
              height: '100%',
              width: `${(item.costPercent as number) * 100}%`,
              background: costColor(item),
            }"
          ></div>
        </div>
        <div class="operate">
          <el-button size="small" type="primary" :icon="Edit" circle @click="showEdit(item)"></el-button>
          <el-button size="small" type="danger" :icon="Delete" circle @click="showDelete(item)"></el-button>
        </div>
      </div>
      <!-- 编辑预算弹窗 -->
      <el-dialog title="编辑预算" class="edit-budget-dialog" v-model="editDialog">
        <el-form :model="editBudgetObj" ref="$editForm" :rules="rules" class="form-container" labelPosition="top">
          <el-form-item prop="costTypeId" required size="small" label="支出类型">
            <el-select style="width: 100%" disabled v-model="editBudgetObj.costTypeId" filterable placeholder="请选择" clearable>
              <template v-for="(item, index) in costTypes" :key="item + '_' + index">
                <el-option v-if="!item?.hidden" :label="item.name" :value="item.id"></el-option>
              </template>
            </el-select>
          </el-form-item>
          <el-form-item prop="budget" required size="small" label="金额">
            <el-input-number v-model="editBudgetObj.budget" :controls="false" :precision="2" :step="0.01" :min="0" placeholder="请输入" />
          </el-form-item>
          <el-form-item class="form-item" size="small">
            <el-button type="primary" :disabled="btnLoading" @click="submitEditBudget">保存</el-button>
            <el-button size="small" :disabled="btnLoading" @click="editDialog = false">取消</el-button>
          </el-form-item>
        </el-form>
      </el-dialog>
      <!-- 删除弹窗 -->
      <el-dialog title="您确定要删除吗？" class="delete-budget-dialog" v-model="deleteDialog">
        <div class="hint">删除后数据将无法恢复</div>
        <template #footer>
          <div class="dialog-footer">
            <el-button size="small" :loading="btnLoading" type="primary" @click="submitDeleteBudget">确定</el-button>
            <el-button size="small" :disabled="btnLoading" @click="deleteDialog = false">取消</el-button>
          </div>
        </template>
      </el-dialog>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useBudget } from './hooks/use-budget'
import { Delete, Edit } from '@element-plus/icons-vue'
import type { Emits } from './type'

const emits = defineEmits<Emits>()

const {
  $addForm,
  $editForm,
  editDialog,
  editBudgetObj,
  btnLoading,
  deleteDialog,
  totalBudget,
  totalCost,
  costTypes,
  addInformation,
  budgetDetails,
  costColor,
  addBudget,
  showEdit,
  submitEditBudget,
  showDelete,
  submitDeleteBudget,
  jumpRecord,
} = useBudget(emits)
const rules = {
  money: [
    { required: true, message: '请输入金额', trigger: 'change' },
    {
      validator: (rule: any, value: any, callback: any) => {
        const num = Number(value)
        if (isNaN(num)) {
          callback(new Error('请输入数字'))
        } else if (num <= 0) {
          callback(new Error('金额必须为正数'))
        } else {
          callback()
        }
      },
      trigger: 'blur',
    },
  ],
  budget: [
    { required: true, message: '请输入金额', trigger: 'change' },
    {
      validator: (rule: any, value: any, callback: any) => {
        const num = Number(value)
        if (isNaN(num)) {
          callback(new Error('请输入数字'))
        } else if (num <= 0) {
          callback(new Error('金额必须为正数'))
        } else {
          callback()
        }
      },
      trigger: 'blur',
    },
  ],
  costTypeId: [{ required: true, message: '请选择支出类型', trigger: 'change' }],
}
</script>

<style scoped lang="scss">
.budget-container {
  width: 100%;
  flex: 1;
  min-height: 0;
  padding: 20px;
  display: flex;
  align-items: stretch;
  overflow: hidden;
  .budget-overview-container {
    width: 300px;
    height: 100%;
    margin-right: 20px;
    border: 1px solid var(--ledger-line);
    border-radius: 12px;
    background: var(--ledger-surface);
    display: flex;
    flex-direction: column;
    .total {
      margin: 18px 18px 0;
      padding-bottom: 14px;
      border-bottom: 1px solid var(--ledger-line);
      .label {
        color: var(--ledger-muted);
        font-size: 12px;
      }
      .num {
        margin-top: 4px;
        color: var(--ledger-ink);
        font-size: 28px;
        font-weight: 700;
        line-height: 1.15;
        letter-spacing: -0.03em;
        font-variant-numeric: tabular-nums;
      }
      &.is-expense .num {
        color: var(--ledger-expense);
      }
    }
    .budget-overview {
      flex: 1;
      min-height: 0;
    }
    .add-data-container {
      width: 100%;
      border-top: 1px solid var(--ledger-line);
      padding: 14px 16px 8px;
      .title {
        color: var(--ledger-ink);
        font-size: 13px;
        font-weight: 600;
      }
      .form-item {
        :deep(.el-form-item__content) {
          justify-content: center;
        }
      }
      :deep(.el-input-number) {
        width: 100%;
      }
      :deep(.el-input-number .el-input__inner) {
        text-align: left;
      }
    }
  }
  .budget-list-cards {
    flex: 1;
    height: 100%;
    min-width: 0;
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-start;
    align-content: flex-start;
    overflow: auto;
    .budget-list-card-item {
      width: 200px;
      min-height: 188px;
      padding: 14px;
      margin: 0 14px 14px 0;
      border: 1px solid var(--ledger-line);
      border-radius: 12px;
      background: var(--ledger-surface);
      cursor: pointer;
      &:hover {
        border-color: #b7d4c8;
      }
      .type {
        color: var(--ledger-ink);
        font-size: 15px;
        font-weight: 650;
        text-align: center;
      }
      .tips {
        margin-top: 10px;
        color: var(--ledger-muted);
        font-size: 12px;
      }
      .line {
        height: 8px;
        width: 100%;
        margin-top: 6px;
        margin-bottom: 8px;
        border-radius: 8px;
        background: var(--ledger-accent);
      }
      .cost {
        background: #e7e5e0;
        overflow: hidden;
        margin-bottom: 16px;
      }
      .operate {
        text-align: center;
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
.delete-budget-dialog {
  width: 380px;
}
.edit-budget-dialog {
  width: 400px;
  .form-item {
    .el-form-item__content {
      justify-content: center;
    }
  }
  .el-input-number {
    width: 100%;
  }
  .el-input-number .el-input__inner {
    text-align: left;
  }
}
</style>
