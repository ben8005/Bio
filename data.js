window.MEDSTAT_DATA = {
  topics: [
    {
      id: "cox-ph",
      title: "Cox 比例風險模型",
      category: "存活分析",
      summary: "分析事件發生時間與共變項的關係，以 hazard ratio 表達相對瞬時風險。",
      tags: ["survival", "HR", "PH assumption", "Schoenfeld"],
      level: "核心",
      accent: "#1d6258",
      useWhen: [
        "結果包含追蹤時間與事件狀態。",
        "研究問題關注共變項調整後的相對 hazard。",
        "競爭事件不是主要問題，或已明確採 cause-specific 分析。"
      ],
      checks: [
        "以 Schoenfeld residual 檢查 proportional hazards assumption。",
        "連續變項的 log-hazard 線性關係，可用 spline 檢查。",
        "檢查極端值、共線性、每個參數的事件數與遺漏值處理。",
        "HR 不是風險比，也不直接表示累積發生率差異。"
      ],
      code: `library(survival)

# status: 1 = event, 0 = censored
fit_cox <- coxph(
  Surv(time, status) ~ age + sex + biomarker,
  data = dat,
  x = TRUE,
  y = TRUE
)

summary(fit_cox)

# PH assumption
ph_test <- cox.zph(fit_cox)
print(ph_test)
plot(ph_test)

# adjusted survival curve
new_patients <- data.frame(
  age = c(60, 60),
  sex = c("Female", "Male"),
  biomarker = c(100, 100)
)
survfit(fit_cox, newdata = new_patients)`,
      pitfall: "若某變項違反 PH assumption，不要只因 p < 0.05 就刪除它；可依研究目的考慮 stratification、time-varying coefficient 或分段模型。"
    },
    {
      id: "competing-risks",
      title: "競爭風險：CIF 與 Fine–Gray",
      category: "存活分析",
      summary: "當其他事件會阻止主要事件發生時，用 CIF 描述機率，並以 Fine–Gray 分析 subdistribution hazard。",
      tags: ["Fine-Gray", "CIF", "cmprsk", "competing risks"],
      level: "進階",
      accent: "#e16d53",
      useWhen: [
        "死亡會阻止非致死性事件發生，例如復發前死亡。",
        "目標是估計真實世界的累積發生機率。",
        "需要比較不同組別的 cumulative incidence function。"
      ],
      checks: [
        "先明確定義 event of interest、competing event 與 censoring。",
        "組間 CIF 比較可使用 Gray's test。",
        "Fine–Gray 的 subdistribution HR 與 cause-specific HR 回答不同問題。",
        "預測模型驗證必須使用能處理競爭事件的 estimator。"
      ],
      code: `library(cmprsk)

# status: 0 = censored, 1 = event of interest, 2 = competing event
cif <- cuminc(
  ftime = dat$time,
  fstatus = dat$status,
  group = dat$group,
  cencode = 0
)
print(cif)       # includes Gray's test
plot(cif)

# Fine-Gray regression
X <- model.matrix(~ age + sex + biomarker, data = dat)[, -1]
fit_fg <- crr(
  ftime = dat$time,
  fstatus = dat$status,
  cov1 = X,
  failcode = 1,
  cencode = 0
)
summary(fit_fg)`,
      pitfall: "把 competing event 當成一般 censoring 後畫 Kaplan–Meier，通常會高估主要事件的累積發生率。"
    },
    {
      id: "rsf-competing",
      title: "競爭風險 Random Survival Forest",
      category: "機器學習",
      summary: "用非參數樹集成捕捉非線性與交互作用，並直接估計不同事件類型的 CIF。",
      tags: ["randomForestSRC", "RSF", "VIMP", "minimal depth"],
      level: "進階",
      accent: "#3f6d83",
      useWhen: [
        "存在競爭事件，且變項可能有非線性或複雜交互作用。",
        "重點包含風險預測或探索變項重要性。",
        "樣本數與事件數足以進行 resampling 與獨立驗證。"
      ],
      checks: [
        "確認 status 是 factor，且層級包含 censoring 與各事件類型。",
        "調整 ntree、mtry、nodesize，並固定 seed 以利重現。",
        "同時查看 VIMP 與 minimal depth，不把排序視為因果效果。",
        "以 time-dependent Brier score、AUC 與 calibration 驗證。"
      ],
      code: `library(randomForestSRC)

# status factor: 0 = censored, 1 = target event, 2 = competing event
dat$status <- factor(dat$status, levels = c(0, 1, 2))

set.seed(20260714)
fit_rsf <- rfsrc(
  Surv(time, status) ~ .,
  data = dat,
  ntree = 1000,
  mtry = max(1, floor(sqrt(ncol(dat) - 2))),
  nodesize = 15,
  splitrule = "logrankCR",
  importance = "permute",
  na.action = "na.impute"
)

print(fit_rsf)
vimp_result <- vimp(fit_rsf)
sort(vimp_result$importance[, 1], decreasing = TRUE)

# predicted CIF for event 1 at model time grid
pred_cif_event1 <- fit_rsf$cif[, , 1]`,
      pitfall: "formula incorrectly specified 常見於 status 未轉成適當的 factor、Surv() 的事件編碼不符套件要求，或公式含有不支援的欄位型態。"
    },
    {
      id: "calibration",
      title: "預測模型 Calibration",
      category: "預測模型",
      summary: "比較預測風險與實際觀察風險是否一致；應同時評估 calibration-in-the-large、slope 與曲線。",
      tags: ["calibration", "slope", "rms", "riskRegression"],
      level: "核心",
      accent: "#d2a83b",
      useWhen: [
        "模型要用於個別風險預測，而非只解釋迴歸係數。",
        "需要評估模型在內部或外部資料的可用性。",
        "比較 Cox、Fine–Gray、RSF 或其他模型的預測品質。"
      ],
      checks: [
        "不要只用 Hosmer–Lemeshow test 判斷 calibration。",
        "避免只畫十等分點；可用平滑曲線並附 bootstrap 校正。",
        "外部驗證需報告 calibration intercept 與 slope。",
        "存活與競爭風險資料要在指定時間點估計觀察風險。"
      ],
      code: `library(riskRegression)

models <- list(
  Cox = fit_cox,
  FineGray = fit_fg_model
)

# Example target times
eval_times <- c(365, 730)

score_obj <- Score(
  object = models,
  formula = Hist(time, status) ~ 1,
  data = validation_dat,
  times = eval_times,
  metrics = c("Brier", "AUC"),
  plots = "calibration",
  conf.int = TRUE,
  cens.method = "ipcw"
)

plotCalibration(
  score_obj,
  times = 365,
  method = "quantile",
  q = 10
)`,
      pitfall: "Calibration 不是 discrimination。AUC 很高的模型仍可能系統性高估或低估個別風險。"
    },
    {
      id: "brier-score",
      title: "Brier score 與 Integrated Brier Score",
      category: "預測模型",
      summary: "衡量預測機率與實際結果的平方誤差，兼顧 discrimination 與 calibration；數值越低越好。",
      tags: ["Brier score", "IBS", "IPCW", "pec"],
      level: "核心",
      accent: "#7f6bb2",
      useWhen: [
        "比較不同預測模型在相同時間點的整體預測誤差。",
        "需要一個 proper scoring rule，而非只報 AUC。",
        "評估整段追蹤期間時，使用 integrated Brier score。"
      ],
      checks: [
        "有 censoring 時需要 IPCW 或其他適當估計方法。",
        "所有模型必須在相同資料、時間點與 censoring 處理下比較。",
        "指定單一時間點時仍需確認該時間附近有足夠 at-risk 人數。",
        "Brier score 的上限與 null model 會受事件率影響。"
      ],
      code: `library(pec)

model_list <- list(
  Cox = fit_cox,
  RSF = fit_rsf
)

pec_obj <- pec(
  object = model_list,
  formula = Surv(time, status) ~ 1,
  data = validation_dat,
  times = seq(90, 730, by = 30),
  cens.model = "cox",
  exact = FALSE,
  splitMethod = "Boot632plus",
  B = 100
)

plot(pec_obj)
crps(pec_obj)  # integrated prediction error`,
      pitfall: "cannot allocate vector 常是時間網格過密、bootstrap 次數過多或物件太大。先縮減 times、B 與保留模型數，再確認記憶體需求。"
    },
    {
      id: "roc-auc",
      title: "ROC、AUC 與 DeLong test",
      category: "預測模型",
      summary: "評估模型區分有無事件者的能力；比較相關 ROC curves 時可使用 paired DeLong test。",
      tags: ["ROC", "AUC", "pROC", "DeLong"],
      level: "核心",
      accent: "#c45c78",
      useWhen: [
        "二元結果需要評估 discrimination。",
        "兩個模型在相同受試者上產生預測值。",
        "需要 AUC、信賴區間或特定閾值的 sensitivity/specificity。"
      ],
      checks: [
        "確認 outcome 的 case/control 方向與 predicted probability 方向。",
        "相同樣本的兩條 ROC 應使用 paired comparison。",
        "類別極不平衡時，同時檢視 precision–recall curve。",
        "time-to-event 資料不要直接忽略 censoring 後套一般 ROC。"
      ],
      code: `library(pROC)

roc_a <- roc(
  response = dat$outcome,
  predictor = dat$pred_model_a,
  levels = c(0, 1),
  direction = "<",
  ci = TRUE
)

roc_b <- roc(dat$outcome, dat$pred_model_b,
             levels = c(0, 1), direction = "<")

auc(roc_a)
ci.auc(roc_a)

# paired DeLong test: same participants
roc.test(roc_a, roc_b, method = "delong", paired = TRUE)

coords(roc_a, "best",
       ret = c("threshold", "sensitivity", "specificity"))`,
      pitfall: "顯著的 DeLong test 不等於模型具有臨床效益；還需考量 calibration、decision curve 與閾值下的實際影響。"
    },
    {
      id: "gee",
      title: "GEE：重複測量與群聚資料",
      category: "縱向資料",
      summary: "估計 population-averaged effect，並以 working correlation 處理同一受試者內的相關性。",
      tags: ["GEE", "geepack", "working correlation", "robust SE"],
      level: "核心",
      accent: "#2f7d8c",
      useWhen: [
        "同一受試者有重複測量，或資料存在群聚結構。",
        "研究目標是族群平均效果，而非個體特異軌跡。",
        "cluster 數量足以支持 robust sandwich SE。"
      ],
      checks: [
        "資料通常需整理成 long format，每列為一次觀察。",
        "選擇正確 family 與 link：Normal/identity、Binomial/logit、Poisson/log。",
        "working correlation 依臨床合理性、QIC 與收斂性選擇。",
        "若關注組別隨時間的差異，納入 group × time interaction。"
      ],
      code: `library(geepack)

fit_gee <- geeglm(
  outcome ~ group * time + age + sex,
  id = subject_id,
  data = dat_long,
  family = gaussian(link = "identity"),
  corstr = "exchangeable"
)

summary(fit_gee)

# Compare working correlation structures with QIC
fit_ind <- update(fit_gee, corstr = "independence")
fit_ar1 <- update(fit_gee, corstr = "ar1")
QIC(fit_ind, fit_gee, fit_ar1)`,
      pitfall: "若某因子在分析子集中只剩一個層級，模型會出現 contrasts 只適用於兩個或更多層次的因子。建模前先檢查 droplevels() 與各層級筆數。"
    },
    {
      id: "meta-analysis",
      title: "隨機效應 Meta-analysis",
      category: "統合分析",
      summary: "整合研究間的效果量，並納入研究間異質性；解讀時需同時看 τ²、I² 與 prediction interval。",
      tags: ["meta-analysis", "random effects", "I²", "prediction interval"],
      level: "核心",
      accent: "#9a6b35",
      useWhen: [
        "多篇研究評估可合理整合的 PICO 與效果量。",
        "預期真實效果會因族群、介入或設計而有差異。",
        "需要量化整體效果與研究間異質性。"
      ],
      checks: [
        "先確認效果方向、單位、時間點與參考組一致。",
        "比例、OR、RR、HR 等常在 log scale 進行分析。",
        "不要僅以 I² 決定是否可以統合。",
        "研究數少時，異質性估計與漏斗圖判讀都不穩定。"
      ],
      code: `library(meta)

# Generic inverse-variance meta-analysis
m <- metagen(
  TE = log_effect,
  seTE = se_log_effect,
  studlab = study,
  data = dat,
  sm = "HR",
  random = TRUE,
  common = FALSE,
  method.tau = "REML",
  hakn = TRUE,
  prediction = TRUE
)

summary(m)
forest(
  m,
  leftcols = c("studlab"),
  leftlabs = c("Study"),
  xlab = "Hazard ratio",
  smlab = "Random-effects model"
)`,
      pitfall: "同一研究的多個效果量通常不獨立。不要直接當成不同研究塞入一般 meta-analysis；需選定效果、合併組別或使用多層／robust 方法。"
    },
    {
      id: "xgboost-shap",
      title: "XGBoost 與 SHAP 解釋",
      category: "機器學習",
      summary: "以 gradient boosting 建立非線性預測模型，再用 SHAP 說明個別變項對預測值的貢獻。",
      tags: ["XGBoost", "SHAP", "caret", "class imbalance"],
      level: "進階",
      accent: "#6c7d35",
      useWhen: [
        "預測是主要目標，資料可能包含非線性與高階交互作用。",
        "有足夠資料進行 tuning、cross-validation 與獨立驗證。",
        "需要 global 與 local 的模型解釋。"
      ],
      checks: [
        "xgb.DMatrix 的 predictors 必須是 numeric matrix，不能含 logical 或 character。",
        "所有 preprocessing 必須在 resampling fold 內完成，避免 leakage。",
        "類別不平衡可評估 class weights、PR-AUC 與適合的 threshold。",
        "SHAP 描述模型行為，不等於因果效果。"
      ],
      code: `library(xgboost)

X <- model.matrix(outcome ~ . - 1, data = train_dat)
y <- as.numeric(train_dat$outcome) - 1

dtrain <- xgb.DMatrix(data = X, label = y)

params <- list(
  objective = "binary:logistic",
  eval_metric = "auc",
  max_depth = 3,
  eta = 0.01,
  subsample = 0.8,
  colsample_bytree = 0.8
)

set.seed(20260714)
fit_xgb <- xgb.train(
  params = params,
  data = dtrain,
  nrounds = 1000,
  watchlist = list(train = dtrain),
  verbose = 0
)

importance <- xgb.importance(model = fit_xgb)
head(importance, 20)

# SHAP contribution for each observation
shap_values <- predict(fit_xgb, X, predcontrib = TRUE)`,
      pitfall: "caret 分類結果的 levels 若不是合法的 R 變數名稱，產生機率欄位時可能出錯。可先使用 make.names(levels(y))，並確認正負類別方向。"
    },
    {
      id: "r-errors",
      title: "R 建模常見錯誤速查",
      category: "資料處理",
      summary: "針對 contrasts、公式、欄位型態與記憶體錯誤，先做系統化資料診斷再修改模型。",
      tags: ["contrasts", "formula", "numeric", "memory"],
      level: "除錯",
      accent: "#b84f49",
      useWhen: [
        "模型突然在子集資料或交叉驗證中失敗。",
        "出現 contrasts、formula incorrectly specified 或 numeric matrix 錯誤。",
        "需要快速確認資料型態、層級與缺失狀況。"
      ],
      checks: [
        "檢查每個 factor 在目前分析資料中是否至少有兩個有效層級。",
        "檢查公式中的 outcome、time、status 與 predictors 是否都存在。",
        "確認 logical、character、list column 已妥善轉換。",
        "先用最小模型重現問題，再逐一加入變項。"
      ],
      code: `# 1. Structure and missingness
str(dat)
sapply(dat, function(x) sum(is.na(x)))

# 2. Number of observed levels / unique values
sapply(dat, function(x) length(unique(x[!is.na(x)])))

# 3. Find factors with fewer than 2 observed levels
factor_levels <- sapply(dat, function(x) {
  if (is.factor(x)) nlevels(droplevels(x)) else NA_integer_
})
factor_levels[factor_levels < 2]

# 4. Drop empty factor levels after filtering
dat <- droplevels(dat)

# 5. Check model variables
vars <- all.vars(Surv(time, status) ~ age + sex + biomarker)
setdiff(vars, names(dat))

# 6. Numeric design matrix for ML
X <- model.matrix(~ . - 1, data = predictor_dat)
stopifnot(is.numeric(X), all(is.finite(X)))`,
      pitfall: "不要只把 factor 強制轉成 numeric 來消除錯誤；這可能把類別編碼錯成連續數值。先釐清變項意義，再使用 factor、dummy encoding 或正確的參考層級。"
    }
  ],

  workflows: [
    {
      id: "time-to-event",
      label: "Time-to-event",
      title: "一般存活結果",
      subtitle: "事件時間 + censoring，且沒有需特別處理的競爭事件。",
      badge: "Surv(time, status)",
      steps: [
        ["定義時間起點", "確認 time zero、事件與 censoring 規則，避免 immortal time bias。"],
        ["描述性分析", "KM curve、median survival、指定時間點 survival probability。"],
        ["模型建置", "Cox PH；必要時使用 spline、strata 或 time-varying effect。"],
        ["驗證與呈現", "PH assumption、calibration、Brier score、time-dependent AUC。"]
      ],
      do: "先用研究問題決定 estimand，再選擇 cause-specific 或一般 Cox。",
      avoid: "不要把 HR 解讀為某時間點的累積風險比。"
    },
    {
      id: "competing",
      label: "競爭風險",
      title: "事件可能被其他事件阻止",
      subtitle: "例如復發前死亡、腎移植前死亡或特定死因分析。",
      badge: "0 / 1 / 2",
      steps: [
        ["定義事件類型", "0=censor、1=主要事件、2=競爭事件；說明 estimand。"],
        ["估計 CIF", "以 cumulative incidence 描述絕對風險，組間可用 Gray's test。"],
        ["選擇模型", "病因研究偏 cause-specific Cox；預後機率可考慮 Fine–Gray。"],
        ["驗證預測", "使用競爭風險版本的 calibration、Brier score 與 time-dependent AUC。"]
      ],
      do: "同時報告各事件類型的累積發生率，讓結果可完整解讀。",
      avoid: "不要把競爭事件直接當一般 censoring 後用 1−KM 當發生率。"
    },
    {
      id: "binary",
      label: "二元結果",
      title: "固定時間點的二元結果",
      subtitle: "例如是否反應、是否發生併發症或診斷分類。",
      badge: "0 / 1",
      steps: [
        ["定義 outcome", "明確定義正類別、評估時間點與排除條件。"],
        ["資料分割", "依研究階段安排 development、internal validation、external validation。"],
        ["模型與調參", "Logistic regression 或 ML；所有 preprocessing 放在 resampling 內。"],
        ["完整評估", "AUC/PR-AUC、calibration、Brier score、decision curve。"]
      ],
      do: "以臨床可用的 threshold 呈現 sensitivity、specificity 與 net benefit。",
      avoid: "不要在同一資料反覆篩變項、調參後，再把 apparent AUC 當最終效能。"
    },
    {
      id: "longitudinal",
      label: "重複測量",
      title: "縱向或群聚結果",
      subtitle: "同一受試者多次測量，觀察值並非彼此獨立。",
      badge: "Long format",
      steps: [
        ["整理資料", "每列一次觀察，保留 subject ID、time、group 與 outcome。"],
        ["選擇 estimand", "GEE：population average；mixed model：subject-specific。"],
        ["指定模型", "選 family/link、working correlation 或 random effects。"],
        ["解讀交互作用", "group × time 顯著時，以 estimated marginal means 與圖形呈現。"]
      ],
      do: "先畫每位受試者與組別平均的時間趨勢，確認資料結構。",
      avoid: "不要把每個時間點拆開做多次獨立檢定，忽略相關性與多重比較。"
    },
    {
      id: "meta",
      label: "Meta-analysis",
      title: "跨研究整合效果量",
      subtitle: "從 PICO、資料萃取到效果量一致化與敏感度分析。",
      badge: "Study level",
      steps: [
        ["鎖定 PICO", "預先定義族群、介入、比較、結果與時間點。"],
        ["雙人資料萃取", "保留 raw data、effect estimate、SE/CI 與風險偏差資訊。"],
        ["效果量整合", "統一方向與尺度；選擇適當 common 或 random-effects model。"],
        ["異質性與穩健性", "τ²、I²、prediction interval、敏感度／次群組分析。"]
      ],
      do: "先建立明確的資料字典與決策規則，再開始批次萃取。",
      avoid: "不要只依統計異質性決定 fixed 或 random effects，也不要任意挑選有利時間點。"
    }
  ],

  modelMap: [
    ["連續型", "Linear regression / LMM / GEE", "β、mean difference", "常態性、線性、變異數、相關結構"],
    ["二元型", "Logistic regression / ML classifier", "OR、predicted risk", "calibration、AUC/PR-AUC、threshold"],
    ["計數型", "Poisson / Negative binomial / GEE", "Rate ratio", "overdispersion、exposure/offset"],
    ["一般存活", "KM / Cox PH / RSF", "Survival probability、HR", "PH assumption、censoring、time zero"],
    ["競爭風險", "CIF / Cause-specific Cox / Fine–Gray / RSF", "CIF、CSHR、SHR", "event coding、estimand、IPCW"],
    ["跨研究效果", "Fixed / Random-effects meta-analysis", "RR、OR、HR、MD、SMD", "τ²、I²、prediction interval、bias"]
  ],

  checklist: [
    "已清楚定義 outcome、time zero、事件與 censoring。",
    "資料前處理全部在 resampling／validation 架構內完成。",
    "遺漏值處理方法與假設已說明。",
    "同時報告 discrimination 與 calibration。",
    "提供信賴區間，不只報單一效能數值。",
    "有檢查 overfitting，並完成內部或外部驗證。",
    "模型解釋沒有被誤寫為因果效果。",
    "程式設定 seed，套件版本與資料流程可重現。"
  ]
};
