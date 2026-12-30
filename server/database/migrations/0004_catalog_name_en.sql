ALTER TABLE "catalog_defaults" ADD COLUMN IF NOT EXISTS "name_en" varchar(64) DEFAULT NULL;
--> statement-breakpoint
ALTER TABLE "bill_cost_types" ADD COLUMN IF NOT EXISTS "name_en" varchar(64) DEFAULT NULL;
--> statement-breakpoint
ALTER TABLE "bill_income_types" ADD COLUMN IF NOT EXISTS "name_en" varchar(64) DEFAULT NULL;
--> statement-breakpoint
ALTER TABLE "bill_pay_methods" ADD COLUMN IF NOT EXISTS "name_en" varchar(64) DEFAULT NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Dining & Groceries' WHERE "kind" = 'cost' AND "id" = '1001' AND "name" = '餐饮买菜' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_cost_types" SET "name_en" = 'Dining & Groceries' WHERE "id" = '1001' AND "name" = '餐饮买菜' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Transport' WHERE "kind" = 'cost' AND "id" = '1002' AND "name" = '交通' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_cost_types" SET "name_en" = 'Transport' WHERE "id" = '1002' AND "name" = '交通' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Clothing' WHERE "kind" = 'cost' AND "id" = '1003' AND "name" = '衣服鞋帽' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_cost_types" SET "name_en" = 'Clothing' WHERE "id" = '1003' AND "name" = '衣服鞋帽' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Daily Necessities' WHERE "kind" = 'cost' AND "id" = '1004' AND "name" = '日用品' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_cost_types" SET "name_en" = 'Daily Necessities' WHERE "id" = '1004' AND "name" = '日用品' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Phone & Internet' WHERE "kind" = 'cost' AND "id" = '1005' AND "name" = '通讯网费' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_cost_types" SET "name_en" = 'Phone & Internet' WHERE "id" = '1005' AND "name" = '通讯网费' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Entertainment' WHERE "kind" = 'cost' AND "id" = '1006' AND "name" = '休闲娱乐' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_cost_types" SET "name_en" = 'Entertainment' WHERE "id" = '1006' AND "name" = '休闲娱乐' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Medical' WHERE "kind" = 'cost' AND "id" = '1007' AND "name" = '医疗' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_cost_types" SET "name_en" = 'Medical' WHERE "id" = '1007' AND "name" = '医疗' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Home' WHERE "kind" = 'cost' AND "id" = '1008' AND "name" = '家居' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_cost_types" SET "name_en" = 'Home' WHERE "id" = '1008' AND "name" = '家居' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Snacks & Drinks' WHERE "kind" = 'cost' AND "id" = '1009' AND "name" = '零食饮料' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_cost_types" SET "name_en" = 'Snacks & Drinks' WHERE "id" = '1009' AND "name" = '零食饮料' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Education' WHERE "kind" = 'cost' AND "id" = '1010' AND "name" = '学习' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_cost_types" SET "name_en" = 'Education' WHERE "id" = '1010' AND "name" = '学习' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Beauty' WHERE "kind" = 'cost' AND "id" = '1011' AND "name" = '护肤彩妆' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_cost_types" SET "name_en" = 'Beauty' WHERE "id" = '1011' AND "name" = '护肤彩妆' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Housing' WHERE "kind" = 'cost' AND "id" = '1012' AND "name" = '住房' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_cost_types" SET "name_en" = 'Housing' WHERE "id" = '1012' AND "name" = '住房' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Electronics' WHERE "kind" = 'cost' AND "id" = '1013' AND "name" = '数码' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_cost_types" SET "name_en" = 'Electronics' WHERE "id" = '1013' AND "name" = '数码' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Family Support' WHERE "kind" = 'cost' AND "id" = '1014' AND "name" = '孝顺' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_cost_types" SET "name_en" = 'Family Support' WHERE "id" = '1014' AND "name" = '孝顺' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Funds' WHERE "kind" = 'cost' AND "id" = '1015' AND "name" = '基金' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_cost_types" SET "name_en" = 'Funds' WHERE "id" = '1015' AND "name" = '基金' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Love Fund' WHERE "kind" = 'cost' AND "id" = '1016' AND "name" = '爱的基金' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_cost_types" SET "name_en" = 'Love Fund' WHERE "id" = '1016' AND "name" = '爱的基金' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Gifts & Social' WHERE "kind" = 'cost' AND "id" = '1017' AND "name" = '人情往来' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_cost_types" SET "name_en" = 'Gifts & Social' WHERE "id" = '1017' AND "name" = '人情往来' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Travel' WHERE "kind" = 'cost' AND "id" = '1018' AND "name" = '出游' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_cost_types" SET "name_en" = 'Travel' WHERE "id" = '1018' AND "name" = '出游' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Other Expenses' WHERE "kind" = 'cost' AND "id" = '1019' AND "name" = '其它支出' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_cost_types" SET "name_en" = 'Other Expenses' WHERE "id" = '1019' AND "name" = '其它支出' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Salary' WHERE "kind" = 'income' AND "id" = '2001' AND "name" = '工资' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_income_types" SET "name_en" = 'Salary' WHERE "id" = '2001' AND "name" = '工资' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Allowance' WHERE "kind" = 'income' AND "id" = '2002' AND "name" = '生活费' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_income_types" SET "name_en" = 'Allowance' WHERE "id" = '2002' AND "name" = '生活费' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Side Income' WHERE "kind" = 'income' AND "id" = '2003' AND "name" = '兼职外快' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_income_types" SET "name_en" = 'Side Income' WHERE "id" = '2003' AND "name" = '兼职外快' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Investment Income' WHERE "kind" = 'income' AND "id" = '2004' AND "name" = '投资收入' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_income_types" SET "name_en" = 'Investment Income' WHERE "id" = '2004' AND "name" = '投资收入' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Bonus' WHERE "kind" = 'income' AND "id" = '2005' AND "name" = '奖金' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_income_types" SET "name_en" = 'Bonus' WHERE "id" = '2005' AND "name" = '奖金' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Benefits' WHERE "kind" = 'income' AND "id" = '2006' AND "name" = '福利' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_income_types" SET "name_en" = 'Benefits' WHERE "id" = '2006' AND "name" = '福利' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Other Income' WHERE "kind" = 'income' AND "id" = '2007' AND "name" = '其它收入' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_income_types" SET "name_en" = 'Other Income' WHERE "id" = '2007' AND "name" = '其它收入' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Alipay' WHERE "kind" = 'pay_method' AND "id" = '3001' AND "name" = '支付宝' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_pay_methods" SET "name_en" = 'Alipay' WHERE "id" = '3001' AND "name" = '支付宝' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'WeChat Pay' WHERE "kind" = 'pay_method' AND "id" = '3002' AND "name" = '微信' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_pay_methods" SET "name_en" = 'WeChat Pay' WHERE "id" = '3002' AND "name" = '微信' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Cash' WHERE "kind" = 'pay_method' AND "id" = '3003' AND "name" = '现金' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_pay_methods" SET "name_en" = 'Cash' WHERE "id" = '3003' AND "name" = '现金' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Debit Card' WHERE "kind" = 'pay_method' AND "id" = '3004' AND "name" = '储蓄卡' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_pay_methods" SET "name_en" = 'Debit Card' WHERE "id" = '3004' AND "name" = '储蓄卡' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "catalog_defaults" SET "name_en" = 'Credit Card' WHERE "kind" = 'pay_method' AND "id" = '3005' AND "name" = '信用卡' AND "name_en" IS NULL;
--> statement-breakpoint
UPDATE "bill_pay_methods" SET "name_en" = 'Credit Card' WHERE "id" = '3005' AND "name" = '信用卡' AND "name_en" IS NULL;
