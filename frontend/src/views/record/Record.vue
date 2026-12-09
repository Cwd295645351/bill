<template>
  <div class="record" :class="{ 'is-income': type === 2 }">
    <div class="timeline-container">
      <div class="locate-bar">
        <span class="locate-label">定位日期</span>
        <el-date-picker v-model="locateDate" value-format="x" type="date" placeholder="请选择日期" clearable />
        <el-button type="primary" @click="locateToDate">定位</el-button>
      </div>
      <div class="timeline-scroll">
        <el-scrollbar ref="scrollbarRef" view-class="list-container" @scroll="onScroll" height="100%">
          <div v-show="loadingDirection === 'newer'" class="tips-label">正在加载数据...</div>
          <div class="month-group" v-for="month in monthGroups" :key="month.month">
            <div class="month-header" @click="toggleMonth(month.month)">
              <span class="month-label">{{ month.label }}</span>
              <span class="month-summary">{{ month.count }} 笔 · {{ Number(month.money).toFixed(2) }}</span>
              <el-icon>
                <ArrowDown v-if="!collapsedMonths.has(month.month)" />
                <ArrowRight v-else />
              </el-icon>
            </div>
            <template v-if="!collapsedMonths.has(month.month)">
              <div class="list-item" v-for="item in month.days" :key="item.date" :data-date="item.date" :class="{ 'is-reverse': item.reverse }">
                <div class="decorate">
                  <div class="line"></div>
                  <div class="circle"></div>
                </div>
                <div class="date">{{ item.date }} {{ item.week }}</div>
                <div class="date-overview">
                  <div class="types">
                    <div class="type-item" v-for="typeData in item.types" :key="typeData.name">
                      {{ typeData.name }}: <span>{{ typeData.money.toFixed(2) }}</span>
                    </div>
                  </div>
                </div>
                <div class="detail">
                  <div
                    class="detail-item"
                    v-for="detail in item.arr"
                    :style="{ '--belong-bg': belongBg(detail.belongUserIds) }"
                    :class="{ 'gray-background': detail.reimbursement !== 0 }"
                    :key="detail.id"
                  >
                    <div class="top">
                      <div class="top-main">
                        <div class="cat-badge">
                          <i v-if="categoryIconClass(detail[typeName])" class="iconfont" :class="categoryIconClass(detail[typeName])" />
                          <span v-else>{{ categoryShort(detail[typeName]) }}</span>
                        </div>
                        <div class="top-text">
                          <span class="cat-name">{{ detail[typeName] }}</span>
                          <span class="sep">·</span>
                          <span class="belong-user">{{ detail.belongUserName }}</span>
                          <span v-if="type === 1" class="pay-tip">{{ detail.payMethodName }}</span>
                        </div>
                      </div>
                      <div class="money">{{ detail.money }}</div>
                    </div>
                    <div class="remark-container">
                      <div class="remark">
                        <span>{{ detail.remark }}</span>
                        <el-link v-if="detail.images && detail.images.length" type="primary" class="photo-link" @click.stop="previewImages(detail)">查看照片 {{ detail.images.length }}</el-link>
                      </div>
                      <div class="operate" v-if="canManage(detail)">
                        <el-link type="info" @click="showEditDialog(detail)">编辑</el-link>
                        <el-link type="danger" @click="showDeleteDialog(detail)">删除</el-link>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </template>
          </div>
          <div v-show="loadingDirection === 'older'" class="tips-label">正在加载数据...</div>
          <div v-show="listFetchedOnce && !hasOlder" class="tips-label">没有更多了</div>
        </el-scrollbar>
      </div>
    </div>
    <div class="header">
      <div class="type-box">
        <ol class="item" :class="{ active: type === 1 }" @click="changeAddType(1)">
          支出
        </ol>
        <ol class="item" :class="{ active: type === 2 }" @click="changeAddType(2)">
          收入
        </ol>
      </div>
      <div class="content">
        <!-- 查询交易 -->
        <el-form v-show="!showAdd" labelPosition="top">
          <el-form-item class="form-item width-300" size="large" label="开始日期">
            <el-date-picker v-model="searchOptions.beginDate" :disabled-date="beginDateOptions" value-format="x" type="date" placeholder="请选择" clearable></el-date-picker>
          </el-form-item>
          <el-form-item class="form-item width-300" size="large" label="结束日期">
            <el-date-picker v-model="searchOptions.endDate" :disabled-date="endDateOptions" value-format="x" type="date" placeholder="请选择" clearable></el-date-picker>
          </el-form-item>
          <el-form-item class="form-item width-300" size="large" label="记账人">
            <el-select v-model="searchOptions.userId" filterable placeholder="请选择" automatic-dropdown clearable>
              <el-option v-for="(item, index) in users" :key="item + '_' + index" :label="item.name" :value="item.id"></el-option>
            </el-select>
          </el-form-item>
          <el-form-item class="form-item width-300" v-show="type === 1" size="large" label="支出类型">
            <el-select v-model="searchOptions.costTypeId" filterable placeholder="请选择" automatic-dropdown clearable>
              <template v-for="(item, index) in costTypes" :key="item + '_' + index">
                <el-option v-if="!item?.hidden" :label="item.name" :value="item.id"></el-option>
              </template>
            </el-select>
          </el-form-item>
          <el-form-item class="form-item width-300" size="large" label="归属人">
            <el-select v-model="searchOptions.belongUserId" filterable placeholder="请选择" :empty-values="[null, undefined]" :value-on-clear="null" automatic-dropdown clearable>
              <el-option label="全部" value=""></el-option>
              <el-option v-for="(item, index) in users" :key="item + '_' + index" :label="item.name" :value="item.id"></el-option>
            </el-select>
          </el-form-item>
          <el-form-item class="form-item width-300" v-show="type === 2" size="large" label="收入类型">
            <el-select v-model="searchOptions.incomesTypeId" filterable placeholder="请选择" automatic-dropdown clearable>
              <template v-for="(item, index) in incomesTypes" :key="item + '_' + index">
                <el-option v-if="!item?.hidden" :label="item.name" :value="item.id"></el-option>
              </template>
            </el-select>
          </el-form-item>
          <el-form-item class="form-item width-300" size="large" label="内容">
            <el-input v-model="searchOptions.remark" placeholder="请输入"></el-input>
          </el-form-item>
          <el-form-item class="form-item width-80" v-show="type === 1" size="large" label="金额范围">
            <el-select v-model="searchOptions.condition" placeholder="请选择">
              <el-option v-for="(item, index) in conditionOptions" :label="item.name" :value="item.id"></el-option>
            </el-select>
            <el-input-number v-model="searchOptions.rangeMoney" :controls="false" :precision="2" :step="0.01" :min="0" placeholder="请输入" />
          </el-form-item>
          <el-form-item class="form-item form-actions" size="large">
            <el-button @click="search">查询</el-button>
            <el-button @click="exportExcel">导出</el-button>
            <el-button v-show="!showAdd" @click="changeAddContainer">新增</el-button>
          </el-form-item>
          <el-form-item class="form-item form-actions form-actions-parse" size="large">
            <el-button @click="batchDialog = true">批量解析</el-button>
            <el-button @click="openImageParse">账单截图解析</el-button>
          </el-form-item>
        </el-form>
        <!-- 新增交易 -->
        <div class="add-data" v-show="showAdd">
          <el-form class="form-container" labelPosition="top">
            <el-form-item class="form-item width-300" size="large" label="日期">
              <el-date-picker v-model="addInformation.date" value-format="x" type="date" placeholder="请选择" clearable></el-date-picker>
            </el-form-item>
            <el-form-item class="form-item width-300" v-show="type === 1" size="large" label="支出类型">
              <el-select filterable v-model="addInformation.costTypeId" placeholder="请选择" automatic-dropdown clearable>
                <template v-for="(item, index) in costTypes" :key="item + '_' + index">
                  <el-option v-if="!item?.hidden" :label="item.name" :value="item.id"></el-option>
                </template>
              </el-select>
            </el-form-item>
            <el-form-item class="form-item width-300" size="large" label="内容">
              <el-input v-model="addInformation.remark" clearable placeholder="请输入"></el-input>
            </el-form-item>
            <el-form-item class="form-item width-300" size="large" label="金额">
              <el-input-number v-model="addInformation.money" :controls="false" :precision="2" :step="0.01" :min="0" placeholder="请输入" />
            </el-form-item>
            <el-form-item class="form-item width-300" size="large" label="归属人">
              <el-select
                v-if="type === 1"
                :model-value="addBelong"
                @update:model-value="onAddBelongChange"
                multiple
                collapse-tags
                collapse-tags-tooltip
                filterable
                placeholder="请选择"
                automatic-dropdown
              >
                <el-option label="全部" :value="PUBLIC_OPTION"></el-option>
                <el-option v-for="item in users" :key="item.id" :label="item.name" :value="item.id"></el-option>
              </el-select>
              <el-select v-else v-model="addIncomeBelong" filterable placeholder="请选择" automatic-dropdown>
                <el-option v-for="item in users" :key="item.id" :label="item.name" :value="item.id"></el-option>
              </el-select>
            </el-form-item>
            <el-form-item class="form-item" v-show="type === 1" size="large" label="报销进度">
              <el-radio-group v-model="addInformation.reimbursement">
                <el-radio :value="0">无需报销</el-radio>
                <el-radio :value="1">待报销</el-radio>
                <el-radio :value="2">已提交</el-radio>
                <el-radio :value="3">已报销</el-radio>
              </el-radio-group>
            </el-form-item>
            <el-form-item class="form-item width-300" v-show="type === 2" size="large" label="收入类型">
              <el-select v-model="addInformation.incomesTypeId" filterable placeholder="请选择" automatic-dropdown clearable>
                <template v-for="(item, index) in incomesTypes" :key="item + '_' + index">
                  <el-option v-if="!item?.hidden" :label="item.name" :value="item.id"></el-option>
                </template>
              </el-select>
            </el-form-item>
            <el-form-item class="form-item" size="large" label="照片">
              <div class="edit-photos">
                <div class="edit-photo" v-for="(img, index) in addImages" :key="img.id || img.viewUrl">
                  <el-image :src="img.viewUrl" fit="cover" :preview-src-list="addPreviewUrls" :initial-index="index" />
                  <button type="button" class="photo-remove" title="删除" @click.stop="removeAddImage(index)">
                    <el-icon :size="12"><Close /></el-icon>
                  </button>
                </div>
                <label v-if="addImages.length < 9" class="edit-photo-add">
                  <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" multiple hidden :disabled="photoUploading || saveLoading" @change="onPickAddPhotos" />
                  <span>{{ photoUploading ? '上传中…' : '+' }}</span>
                </label>
              </div>
              <div class="photo-tip">最多 9 张，单张不超过 10MB；单条新增与编辑均可附照片</div>
            </el-form-item>
            <el-form-item class="form-item" size="large">
              <el-button :disabled="saveLoading || photoUploading" :loading="saveLoading || photoUploading" @click="addInfo">保存</el-button>
              <el-button :disabled="saveLoading || photoUploading" @click="changeAddContainer">取消</el-button>
            </el-form-item>
          </el-form>
        </div>
      </div>
    </div>
    <el-dialog title="您确定要删除吗？" class="delete-transaction-dialog" v-model="deleteDialog">
      <div class="hint">删除后数据将无法恢复</div>
      <template #footer>
        <div class="dialog-footer">
          <el-button size="large" :loading="btnLoading" type="primary" @click="submitDeleteTransaction">确定</el-button>
          <el-button size="large" :disabled="btnLoading" @click="deleteDialog = false">取消</el-button>
        </div>
      </template>
    </el-dialog>
    <el-dialog title="编辑明细" class="edit-transaction-dialog" v-model="editDialog">
      <el-form v-if="editDialog" class="form-container">
        <el-form-item class="form-item" size="large" label="日期">
          <el-date-picker v-model="operateData.date" value-format="x" type="date" placeholder="请选择" style="width: 100%" clearable></el-date-picker>
        </el-form-item>
        <el-form-item class="form-item" v-show="type === 1" size="large" label="支出类型">
          <el-select v-model="operateData.costTypeId" filterable placeholder="请选择" automatic-dropdown clearable>
            <template v-for="(item, index) in costTypes" :key="item + '_' + index">
              <el-option v-if="!item?.hidden" :label="item.name" :value="item.id"></el-option>
            </template>
          </el-select>
        </el-form-item>
        <el-form-item class="form-item" size="large" label="归属人">
          <el-select
            v-if="type === 1"
            :model-value="editBelong"
            @update:model-value="onEditBelongChange"
            multiple
            collapse-tags
            collapse-tags-tooltip
            filterable
            placeholder="请选择"
            automatic-dropdown
          >
            <el-option label="全部" :value="PUBLIC_OPTION"></el-option>
            <el-option v-for="item in users" :key="item.id" :label="item.name" :value="item.id"></el-option>
          </el-select>
          <el-select v-else v-model="editIncomeBelong" filterable placeholder="请选择" automatic-dropdown>
            <el-option v-for="item in users" :key="item.id" :label="item.name" :value="item.id"></el-option>
          </el-select>
        </el-form-item>
        <el-form-item class="form-item" size="large" label="金额">
          <el-input-number v-model="operateData.money" :controls="false" :precision="2" :step="0.01" :min="0" placeholder="请输入" />
        </el-form-item>
        <el-form-item class="form-item" v-show="type === 1" size="large" label="报销进度">
          <el-radio-group v-model="operateData.reimbursement">
            <el-radio :value="0">无需报销</el-radio>
            <el-radio :value="1">待报销</el-radio>
            <el-radio :value="2">已提交</el-radio>
            <el-radio :value="3">已报销</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item class="form-item" v-show="type === 2" size="large" label="收入类型">
          <el-select v-model="operateData.incomesTypeId" filterable placeholder="请选择" automatic-dropdown clearable>
            <template v-for="(item, index) in incomesTypes" :key="item + '_' + index">
              <el-option v-if="!item?.hidden" :label="item.name" :value="item.id"></el-option>
            </template>
          </el-select>
        </el-form-item>

        <el-form-item class="form-item" size="large" label="内容">
          <el-input v-model="operateData.remark" placeholder="请输入"></el-input>
        </el-form-item>
        <el-form-item class="form-item" size="large" label="照片">
          <div class="edit-photos">
            <div class="edit-photo" v-for="(img, index) in editImages" :key="img.id || img.viewUrl">
              <el-image :src="img.viewUrl" fit="cover" :preview-src-list="editPreviewUrls" :initial-index="index" />
              <button type="button" class="photo-remove" title="删除" @click.stop="removeEditImage(index)">
                <el-icon :size="12"><Close /></el-icon>
              </button>
            </div>
            <label v-if="editImages.length < 9" class="edit-photo-add">
              <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" multiple hidden :disabled="photoUploading || btnLoading" @change="onPickEditPhotos" />
              <span>{{ photoUploading ? '上传中…' : '+' }}</span>
            </label>
          </div>
          <div class="photo-tip">最多 9 张，单张不超过 10MB；单条新增与编辑均可附照片</div>
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button size="large" :loading="btnLoading || photoUploading" type="primary" @click="submitEditTransaction">确定</el-button>
          <el-button size="large" :disabled="btnLoading || photoUploading" @click="closeEditDialog">取消</el-button>
        </div>
      </template>
    </el-dialog>
    <el-image-viewer v-if="previewVisible" :url-list="previewUrls" :initial-index="previewIndex" @close="previewVisible = false" />
    <el-dialog title="账单截图解析" class="batch-parse-dialog" v-model="imageParseDialog" :close-on-click-modal="false" width="480px">
      <p style="margin: 0 0 12px; color: #5b6b66; font-size: 13px; line-height: 1.5">选择 1～9 张账单列表截图（jpeg/png/webp），一次识别；结果进入下方批量表核对，截图不会保存为附图。</p>
      <input ref="imageParseInputRef" type="file" accept="image/jpeg,image/png,image/webp" multiple style="display: none" @change="onImageParseFiles" />
      <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap">
        <el-button @click="imageParseInputRef?.click()">选图（{{ imageParseFiles.length }}/9）</el-button>
        <el-button v-if="imageParseFiles.length" plain @click="imageParseFiles = []">清空</el-button>
        <el-button type="primary" :loading="loading" @click="handleImageParse">解析</el-button>
      </div>
      <ul v-if="imageParseFiles.length" style="margin: 12px 0 0; padding-left: 18px; font-size: 12px; color: #5b6b66">
        <li v-for="(f, i) in imageParseFiles" :key="i">{{ f.name }}</li>
      </ul>
    </el-dialog>
    <el-dialog title="批量解析" class="batch-parse-dialog" v-model="batchDialog" :close-on-click-modal="false">
      <div class="batch-input-area">
        <el-input v-model="batchText" type="textarea" :rows="6" placeholder="请输入内容，每行一条记录..." />
        <el-button type="primary" @click="handleBatchParse" :loading="loading" style="margin-top: 10px">解析</el-button>
      </div>
      <el-table v-if="batchResults.length" :data="batchResults" max-height="600" style="margin-top: 15px" border>
        <el-table-column label="内容" min-width="180">
          <template #default="{ row }">
            <el-input v-model="row.remark" size="small" />
          </template>
        </el-table-column>
        <el-table-column label="收支" width="90">
          <template #default="{ row }">
            <el-select v-model="row.type" size="small" @change="onBatchTypeChange(row as BatchDraftRow)">
              <el-option label="支出" :value="1" />
              <el-option label="收入" :value="2" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="类型" width="150">
          <template #default="{ row }">
            <el-select v-if="row.type === 2" v-model="row.incomesTypeId" filterable size="small" placeholder="请选择">
              <template v-for="item in incomesTypes" :key="item.id">
                <el-option v-if="!item?.hidden" :label="item.name" :value="item.id" />
              </template>
            </el-select>
            <el-select v-else v-model="row.costTypeId" filterable size="small" placeholder="请选择">
              <template v-for="item in costTypes" :key="item.id">
                <el-option v-if="!item?.hidden" :label="item.name" :value="item.id" />
              </template>
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="金额" width="110">
          <template #default="{ row }">
            <el-input-number v-model="row.money" :controls="false" :precision="2" :step="0.01" :min="0" size="small" style="width: 100%" />
          </template>
        </el-table-column>
        <el-table-column label="日期" width="180">
          <template #default="{ row }">
            <el-date-picker v-model="row.date" value-format="x" type="date" size="small" placeholder="请选择" style="width: 100%" />
          </template>
        </el-table-column>
        <el-table-column label="归属人" width="140">
          <template #default="{ row }">
            <el-select v-model="row.belongUserId" filterable size="small" placeholder="请选择" :empty-values="[null, undefined]" :value-on-clear="null" :clearable="row.type !== 2">
              <el-option v-if="row.type !== 2" label="全部" value="" />
              <el-option v-for="item in users" :key="item.id" :label="item.name" :value="item.id" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="70" align="center">
          <template #default="{ $index }">
            <el-button type="danger" link size="small" @click="removeBatchRow($index)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <template #footer>
        <el-button type="primary" @click="handleBatchSave" :loading="batchSaving" :disabled="batchResults.length === 0">批量保存</el-button>
        <el-button @click="batchDialog = false">取消</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useBillStore } from '@/store'
import { ArrowDown, ArrowRight, Close } from '@element-plus/icons-vue'
import { useAddEdit } from './hooks/use-add-edit'
import { useRecord } from './hooks/use-record'
import { useParse } from './hooks/use-parse'
import { PUBLIC_OPTION } from './hooks/use-belong-select'
import type { Information } from './type'
import { resolveCategoryIcon } from '@/utils/category-icon'

/** 流水明细行分类图标 class；无匹配返回空串 */
function categoryIconClass(name: string | undefined) {
  return resolveCategoryIcon(String(name || '')).iconClass
}

function categoryShort(name: string | undefined) {
  return resolveCategoryIcon(String(name || '')).short
}

const {
  loadingDirection,
  hasOlder,
  listFetchedOnce,
  type,
  typeName,
  searchOptions,
  conditionOptions,
  beginDateOptions,
  endDateOptions,
  users,
  costTypes,
  incomesTypes,
  payMethods,
  monthGroups,
  collapsedMonths,
  locateDate,
  scrollbarRef,
  userInfo,
  exportExcel,
  onScroll,
  locateToDate,
  toggleMonth,
  changeAddType,
  search,
} = useRecord()
const { bill } = storeToRefs(useBillStore())
const canManage = (detail: { userId?: string }) => {
  const me = userInfo.value?.userId
  if (!me) return false
  if (String(detail.userId || '') === String(me)) return true
  if (!bill.value || String(bill.value.creator) !== String(me)) return false
  return !users.value.some((item) => String(item.id) === String(detail.userId || ''))
}
const {
  showAdd,
  saveLoading,
  batchSaving,
  deleteDialog,
  editDialog,
  btnLoading,
  photoUploading,
  addInformation,
  addBelong,
  onAddBelongChange,
  addIncomeBelong,
  operateData,
  editBelong,
  onEditBelongChange,
  editIncomeBelong,
  editImages,
  addImages,
  showDeleteDialog,
  showEditDialog,
  closeEditDialog,
  submitDeleteTransaction,
  submitEditTransaction,
  addInfo,
  batchAdd,
  changeAddContainer,
  removeEditImage,
  removeAddImage,
  addEditImages,
  addAddImages,
} = useAddEdit({ search, type })

const { parseBatch, parseImage, loading } = useParse()

const previewVisible = ref(false)
const previewUrls = ref<string[]>([])
const previewIndex = ref(0)
const editPreviewUrls = computed(() => editImages.value.map((img) => img.viewUrl))
const addPreviewUrls = computed(() => addImages.value.map((img) => img.viewUrl))

/** 时间线打开照片预览（账本成员均可看，不进入编辑） */
const previewImages = (detail: Information) => {
  const imgs = (detail.images || []).slice().sort((a, b) => (a.sort || 0) - (b.sort || 0))
  const urls = imgs.map((img) => img.viewUrl).filter(Boolean)
  if (!urls.length) return
  previewUrls.value = urls
  previewIndex.value = 0
  previewVisible.value = true
}

const onPickEditPhotos = (e: Event) => {
  const input = e.target as HTMLInputElement
  if (!input.files || !input.files.length) return
  addEditImages(input.files)
  input.value = ''
}

const onPickAddPhotos = (e: Event) => {
  const input = e.target as HTMLInputElement
  if (!input.files || !input.files.length) return
  addAddImages(input.files)
  input.value = ''
}

/** 归属人卡片底色。「全部」保持白底，多人用固定底色，单人按账本成员顺序循环取色 */
const belongPalette = ['#f8f1e6', '#e7f3ef', '#e8f5ee', '#f8eeec', '#f6f1ea', '#eef2f0', '#f3f7f5', '#f6f0ea']
const MULTI_BELONG_BG = '#e7e5e0'
const belongBg = (belongUserIds: string[] = []) => {
  if (!belongUserIds.length) return '#fffcf8'
  if (belongUserIds.length > 1) return MULTI_BELONG_BG
  const belongUserId = belongUserIds[0]
  const index = users.value.findIndex((user) => user.id === belongUserId)
  if (index >= 0) return belongPalette[index % belongPalette.length]
  let hash = 0
  for (let i = 0; i < belongUserId.length; i++) hash = (hash * 31 + belongUserId.charCodeAt(i)) >>> 0
  return belongPalette[hash % belongPalette.length]
}

/** 批量解析相关 */
const batchDialog = ref(false)
const batchText = ref('')
/** 账单截图解析选图 */
const imageParseDialog = ref(false)
const imageParseFiles = ref<File[]>([])
const imageParseInputRef = ref<HTMLInputElement | null>(null)
type BatchDraftRow = {
  remark: string
  type: 1 | 2
  costTypeId: string
  incomesTypeId: string
  money: number
  date: number
  belongUserId: string
}

const batchResults = ref<BatchDraftRow[]>([])

const openImageParse = () => {
  imageParseFiles.value = []
  imageParseDialog.value = true
}

const onImageParseFiles = (e: Event) => {
  const input = e.target as HTMLInputElement
  imageParseFiles.value = Array.from(input.files || []).slice(0, 9)
  input.value = ''
}

const applyBatchRows = (results: BatchDraftRow[]) => {
  batchResults.value = results.map((row) => {
    const next: BatchDraftRow = {
      ...row,
      type: row.type === 2 ? 2 : 1,
    }
    if (next.type === 2 && !next.belongUserId) {
      next.belongUserId = String(userInfo.value?.userId || users.value[0]?.id || '')
    }
    return next
  })
}

const handleImageParse = async () => {
  if (!imageParseFiles.value.length) {
    ElMessage.warning('请选择 1～9 张图片')
    return
  }
  const results = await parseImage(imageParseFiles.value)
  if (!results.length) return
  applyBatchRows(results)
  imageParseDialog.value = false
  batchDialog.value = true
}

/** 切到收入时清掉支出类型；收入归属不能是「全部」 */
const onBatchTypeChange = (row: BatchDraftRow) => {
  if (row.type === 2) {
    row.costTypeId = ''
    if (!row.belongUserId) {
      row.belongUserId = String(userInfo.value?.userId || users.value[0]?.id || '')
    }
    return
  }
  row.incomesTypeId = ''
}

/** 删除结果表草稿前先确认，不影响已保存明细 */
const removeBatchRow = async (index: number) => {
  try {
    await ElMessageBox.confirm('确定删除该行解析结果？', '删除确认', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning',
    })
    batchResults.value.splice(index, 1)
  } catch {
    // 取消时保留该行及已改字段
  }
}

const handleBatchParse = async () => {
  if (!batchText.value.trim()) {
    ElMessage.warning('请输入内容')
    return
  }
  const results = await parseBatch(batchText.value)
  applyBatchRows(results)
}

const handleBatchSave = async () => {
  const invalidIncome = batchResults.value.some((row) => row.type === 2 && !row.belongUserId)
  if (invalidIncome) {
    ElMessage.warning('收入行只能归属一名成员')
    return
  }
  const success = await batchAdd(batchResults.value)
  if (success) {
    batchDialog.value = false
    batchText.value = ''
    batchResults.value = []
  }
}
</script>

<style scoped lang="scss">
.record {
  flex: 1;
  min-height: 0;
  width: 100%;
  background: var(--ledger-paper);
  color: var(--ledger-ink);
  padding: 20px;
  display: flex;

  .timeline-container {
    flex: 1;
    min-width: 0;
    height: 100%;
    background: var(--ledger-surface);
    border: 1px solid var(--ledger-line);
    border-radius: 12px;
    display: flex;
    flex-direction: column;
    .locate-bar {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 16px;
      border-bottom: 1px solid var(--ledger-line);
      .locate-label {
        font-size: 16px;
        color: var(--ledger-muted);
        flex-shrink: 0;
      }
      :deep(.el-date-editor) {
        width: 180px;
      }
    }
    .timeline-scroll {
      flex: 1;
      min-height: 0;
      overflow: hidden;
    }
    :deep(.list-container) {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      padding-top: 20px;
    }
    .month-group {
      width: 100%;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
    }
    .month-header {
      align-self: stretch;
      position: relative;
      z-index: 1;
      margin: 16px 16px 8px;
      padding: 8px 16px;
      display: flex;
      align-items: center;
      justify-content: flex-start;
      gap: 12px;
      background: var(--ledger-accent-soft);
      border-radius: 8px;
      cursor: pointer;
      user-select: none;
      .month-label {
        font-size: 16px;
        font-weight: 650;
        color: var(--ledger-ink);
      }
      .month-summary {
        font-size: 16px;
        color: var(--ledger-muted);
        font-variant-numeric: tabular-nums;
      }
    }
    .month-header + .list-item {
      margin-top: 28px;
    }
    .list-item {
      width: 50%;
      padding: 40px 20px 30px;
      height: fit-content;
      position: relative;
      .decorate {
        position: absolute;
        left: -5px;
        top: 0;
        height: 100%;
        width: fit-content;
        .circle {
          width: 30px;
          height: 30px;
          position: absolute;
          top: -15px;
          left: -10px;
          border-radius: 50%;
          background: var(--ledger-accent);
        }
        .line {
          height: 100%;
          width: 10px;
          background: #d7e3de;
          position: relative;
          border-radius: 5px;
        }
      }
      .date {
        position: absolute;
        left: -160px;
        top: -12px;
        width: fit-content;
        color: var(--ledger-ink);
        font-size: 16px;
        font-weight: 650;
      }
      .types {
        display: flex;
        align-items: center;
        position: absolute;
        top: -15px;
        .type-item {
          width: fit-content;
          padding: 5px;
          font-size: 16px;
          border: 1px solid #d2e2de;
          border-radius: 8px;
          background: var(--ledger-accent-soft);
          color: var(--ledger-ink);
          &.type-item {
            margin-left: 10px;
          }
        }
      }
      .detail {
        height: 70%;
        font-size: 16px;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        .detail-item {
          border: 1px solid var(--ledger-line);
          border-radius: 12px;
          width: 500px;
          padding: 12px;
          background-color: var(--belong-bg, var(--ledger-surface));
          &.gray-background {
            background: #f3f1ec;
          }
          .top {
            display: flex;
            align-items: center;
            font-size: 16px;
            font-weight: 650;
            justify-content: space-between;
            gap: 12px;
            .top-main {
              display: flex;
              align-items: center;
              min-width: 0;
              flex: 1;
            }
            .cat-badge {
              flex-shrink: 0;
              width: 36px;
              height: 36px;
              margin-right: 10px;
              border-radius: 18px;
              border: 1px solid #d1d5db;
              color: #4b5563;
              display: flex;
              align-items: center;
              justify-content: center;
              font-size: 16px;
              font-weight: 400;
              background: #f3f4f6;
              box-sizing: border-box;
              .iconfont {
                font-size: 16px;
                line-height: 1;
              }
            }
            .top-text {
              min-width: 0;
              display: flex;
              align-items: center;
              flex-wrap: wrap;
              line-height: 1.35;
            }
            .cat-name {
              color: var(--ledger-muted);
              white-space: nowrap;
            }
            .belong-user {
              color: var(--ledger-accent);
              white-space: nowrap;
            }
            .sep {
              margin: 0 6px;
              color: var(--ledger-faint);
              font-weight: 400;
            }
            .pay-tip {
              margin-left: 8px;
              color: var(--ledger-muted);
              font-size: 14px;
              font-weight: 500;
            }
            .money {
              color: var(--ledger-expense);
              font-variant-numeric: tabular-nums;
              flex-shrink: 0;
            }
          }

          .remark-container {
            font-size: 16px;
            color: var(--ledger-muted);
            margin-top: 10px;
            display: flex;
            justify-content: space-between;
            .remark {
              flex: 1;
              min-width: 0;
              word-break: break-all;
              .photo-link {
                display: inline-block;
                margin-left: 8px;
                font-size: 16px;
                vertical-align: baseline;
              }
            }
            .operate {
              margin-left: 40px;
              .el-link {
                font-size: 14px;
              }
              .el-link + .el-link {
                margin-left: 5px;
              }
            }
          }
          & + .detail-item {
            margin-top: 10px;
          }
        }
      }
      &.is-reverse {
        align-self: flex-start;
        .decorate {
          left: unset;
          right: -5px;
        }
        .date {
          left: unset;
          right: -160px;
        }
        .types {
          right: 20px;
        }
        .detail {
          align-items: flex-end;
        }
      }
    }
    .tips-label {
      flex: 1;
      align-self: center;
      margin-top: 20px;
      width: 100%;
      text-align: center;
      background: var(--ledger-paper);
      color: var(--ledger-muted);
      height: 48px;
      line-height: 48px;
    }
  }
  &.is-income .detail-item .money {
    color: var(--ledger-income);
  }
  .header {
    width: 360px;
    padding: 14px;
    overflow: auto;
    margin-left: 16px;
    background: var(--ledger-surface);
    border: 1px solid var(--ledger-line);
    border-radius: 12px;
    .type-box {
      width: 100%;
      height: 36px;
      margin-bottom: 14px;
      border: 1px solid var(--ledger-line);
      border-radius: 8px;
      overflow: hidden;
      display: flex;
      .item {
        flex: 1;
        min-width: 0;
        height: 100%;
        cursor: pointer;
        text-align: center;
        color: var(--ledger-muted);
        font-size: 14px;
        line-height: 34px;
        &.active {
          background: var(--ledger-accent);
          color: #fff;
          font-weight: 600;
        }
      }
    }
    .content {
      flex: 1;
      .form-item {
        margin-bottom: 10px;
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
.record {
  .el-form-item__label {
    font-size: 14px;
  }
  .el-form--inline .el-form-item {
    margin-right: 10px;
  }
  .width-300 {
    .el-date-editor,
    .el-select,
    .el-input,
    .el-input-number,
    .el-input__wrapper {
      width: 100%;
      font-size: 16px;
    }
    .el-input-number .el-input__inner {
      text-align: left;
    }
  }
  .width-80 {
    .el-form-item__content {
      flex-wrap: nowrap;
      gap: 8px;
    }
    .el-select {
      width: 108px;
      flex: 0 0 108px;
    }
    .el-input,
    .el-input-number {
      flex: 1;
      min-width: 0;
      width: auto;
      font-size: 16px;
    }
    .el-input-number .el-input__inner {
      text-align: left;
    }
    .el-input__wrapper {
      width: 100%;
    }
  }
  .form-actions {
    .el-form-item__content {
      display: flex;
      width: 100%;
      flex-wrap: nowrap;
      gap: 8px;
    }
    .el-button {
      flex: 1;
      margin-left: 0;
      white-space: nowrap;
    }
  }
  /* 解析按钮独占第二行，同样铺满 300 宽 */
  .form-actions-parse {
    display: flex;
  }
  .el-radio {
    margin-right: 10px;
  }
}
.delete-transaction-dialog {
  width: 380px;
}
.edit-transaction-dialog {
  width: 430px;
  .form-item {
    .el-form-item__label {
      width: 70px;
    }
    .el-date-editor,
    .el-input,
    .el-input-number,
    .el-input__wrapper {
      width: 310px;
    }
    .el-input-number .el-input__inner {
      text-align: left;
    }
  }
}
/* 新增表单与编辑弹窗共用照片区样式 */
.edit-photos {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  width: 310px;
}
.edit-photo {
  position: relative;
  width: 72px;
  height: 72px;
  .el-image {
    width: 72px;
    height: 72px;
    border-radius: 8px;
  }
  .photo-remove {
    position: absolute;
    top: 0;
    right: 0;
    z-index: 2;
    width: 20px;
    height: 20px;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    border: none;
    border-radius: 0 8px 0 6px;
    color: #fff;
    background: rgba(0, 0, 0, 0.5);
    cursor: pointer;
    line-height: 1;
    &:hover {
      background: rgba(0, 0, 0, 0.7);
    }
  }
}
.edit-photo-add {
  box-sizing: border-box;
  width: 72px;
  height: 72px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px dashed #d5ddd6;
  border-radius: 8px;
  color: var(--ledger-muted);
  background: var(--ledger-paper);
  font-size: 28px;
  line-height: 1;
  cursor: pointer;
  user-select: none;
  &:hover {
    border-color: var(--ledger-accent);
    color: var(--ledger-accent);
  }
}
.photo-tip {
  margin-top: 6px;
  color: var(--ledger-muted);
  font-size: 12px;
  line-height: 1.4;
}
.batch-parse-dialog {
  width: 960px;
  .batch-input-area {
    display: flex;
    flex-direction: column;
  }
  .el-table {
    font-size: 14px;
  }
  .el-input-number {
    width: 100%;
  }
  .el-input-number .el-input__inner {
    text-align: left;
  }
}
</style>
