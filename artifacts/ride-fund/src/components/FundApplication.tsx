import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { motion, AnimatePresence } from "framer-motion";
import { RaisedButton } from "@/components/RaisedButton";
import { Icon } from "@/components/Icon";
import { cn } from "@/lib/utils";

const formSchema = z.object({
  contactMethod: z.enum(["telegram", "x"]),
  contactHandle: z.string().trim().min(1, "Enter your handle"),
  sourceOfFunds: z.enum(["deposits", "token_launch"]).optional(),
  accessRights: z.array(z.enum(["public", "private_whitelisted", "gated", "unknown"])),
  tiered: z.boolean(),
  assetTypes: z.array(z.enum(["blue_chip", "tokenized_equities", "ownership_coins", "jupiter_strict", "other", "unknown"])),
  customBasket: z.string(),
  liquidityMinimum: z.number().min(0, "Enter a value of 0 or more"),
  slippageMaximum: z.number().min(0, "Enter a value of 0 or more").max(100, "Use a percentage from 0 to 100"),
  maximumTradeSize: z.number().min(0.1, "Enter a value above 0").max(100, "Maximum is 100%"),
  minimumCollateralAmount: z.number().min(0, "Enter a value of 0 or more"),
  collateralType: z.enum(["usdc", "spl_token"]),
  automaticLiquidation: z.boolean(),
  liquidationMultiplier: z.number().min(1).max(10),
}).superRefine((data, ctx) => {
  if (!data.sourceOfFunds) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["sourceOfFunds"], message: "Choose how the vault will be funded" });
  }
  if (data.accessRights.length === 0) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["accessRights"], message: "Choose at least one access option" });
  }
  if (data.assetTypes.length === 0) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["assetTypes"], message: "Choose at least one asset type" });
  }
  if (data.assetTypes.includes("other") && !data.customBasket.trim()) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["customBasket"], message: "Describe your custom basket" });
  }
});

type FormData = z.infer<typeof formSchema>;
const STORAGE_KEY = "ride_vault_walkthrough_v2";
const STEPS = ["Identity", "Source", "Access", "Assets", "Advanced", "Trade dynamics", "Review"];

const defaultValues: FormData = {
  contactMethod: "telegram",
  contactHandle: "",
  accessRights: [],
  tiered: false,
  assetTypes: [],
  customBasket: "",
  liquidityMinimum: 0,
  slippageMaximum: 1,
  maximumTradeSize: 10,
  minimumCollateralAmount: 0,
  collateralType: "usdc",
  automaticLiquidation: false,
  liquidationMultiplier: 1,
};

function readDraft(): FormData {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return defaultValues;
    const parsed = JSON.parse(saved) as Partial<FormData>;
    return {
      ...defaultValues,
      ...parsed,
      contactMethod: parsed.contactMethod === "x" ? "x" : "telegram",
      sourceOfFunds: undefined,
      accessRights: Array.isArray(parsed.accessRights) ? parsed.accessRights.filter((item) =>
        ["public", "private_whitelisted", "gated", "unknown"].includes(item),
      ) as FormData["accessRights"] : [],
      assetTypes: Array.isArray(parsed.assetTypes) ? parsed.assetTypes.filter((item) =>
        ["blue_chip", "tokenized_equities", "ownership_coins", "jupiter_strict", "other", "unknown"].includes(item),
      ) as FormData["assetTypes"] : [],
      customBasket: typeof parsed.customBasket === "string" ? parsed.customBasket : "",
      tiered: Boolean(parsed.tiered),
      automaticLiquidation: Boolean(parsed.automaticLiquidation),
      collateralType: parsed.collateralType === "spl_token" ? "spl_token" : "usdc",
      liquidationMultiplier: typeof parsed.liquidationMultiplier === "number" ? parsed.liquidationMultiplier : 1,
    };
  } catch {
    return defaultValues;
  }
}

export function FundApplication() {
  const [currentStep, setCurrentStep] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: readDraft(),
    mode: "onSubmit",
  });
  const { watch, handleSubmit, register, setValue, getValues, trigger, formState: { errors } } = form;
  const formData = watch();

  useEffect(() => {
    const subscription = watch((value) => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
      } catch {
        // Draft persistence is best-effort when browser storage is unavailable.
      }
    });
    return () => subscription.unsubscribe();
  }, [watch]);

  const validateStep = async () => {
    const fields: (keyof FormData)[][] = [
      ["contactMethod", "contactHandle"],
      ["sourceOfFunds"],
      ["accessRights"],
      ["assetTypes", "customBasket"],
      ["liquidityMinimum", "slippageMaximum"],
      ["maximumTradeSize", "minimumCollateralAmount", "collateralType", "automaticLiquidation", "liquidationMultiplier"],
      [],
    ];
    const valid = await trigger(fields[currentStep]);
    if (!valid) return;
    if (currentStep === 1 && getValues("sourceOfFunds") === "token_launch") {
      window.location.assign("https://www.ride.markets/launchpad");
      return;
    }
    setCurrentStep((step) => Math.min(step + 1, STEPS.length - 1));
  };

  const toggleListValue = (field: "accessRights" | "assetTypes", value: string) => {
    const current = getValues(field) as string[];
    const updated = current.includes(value) ? current.filter((item) => item !== value) : [...current, value];
    setValue(field, updated as FormData[typeof field], { shouldDirty: true, shouldValidate: true });
    if (field === "assetTypes" && value === "other" && current.includes("other")) {
      setValue("customBasket", "", { shouldDirty: true });
    }
  };

  const completeWalkthrough = () => {
    setIsComplete(true);
  };

  if (isComplete) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-bkg-2 p-8 md:p-10 chamfer-lg border border-bkg-4 text-center space-y-6"
      >
        <div className="w-16 h-16 bg-bkg-3 flex items-center justify-center mx-auto chamfer">
          <Icon name="CheckCircle" className="w-8 h-8 text-success" />
        </div>
        <p className="label text-active">Walkthrough complete</p>
        <h2 className="font-display text-3xl font-bold text-fgd-1">You’ve mapped the choices.</h2>
        <p className="text-fgd-2 max-w-md mx-auto">
          Nothing here has been submitted or locked in. Your draft stays saved in this browser, ready to revisit.
        </p>
        <RaisedButton data-testid="button-revisit-walkthrough" onClick={() => { setIsComplete(false); setCurrentStep(0); }}>
          Revisit walkthrough
        </RaisedButton>
      </motion.div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="border-l-2 border-active pl-4 py-1">
        <p className="font-display text-sm uppercase tracking-[0.12em] text-active mb-1">A guided vault walkthrough</p>
        <p className="text-fgd-2 text-sm leading-relaxed">
          Your selections are not final. This walkthrough helps you understand how a Ride vault works and the choices you’ll need to make.
        </p>
      </div>
      <div className="flex md:hidden items-center justify-between font-display text-xs uppercase tracking-wider text-fgd-3" aria-live="polite">
        <span>Step {currentStep + 1} of {STEPS.length}</span>
        <span className="text-active">{STEPS[currentStep]}</span>
      </div>
      <div className="flex items-center justify-between gap-2">
        {STEPS.map((step, idx) => (
          <div key={step} className="flex-1 space-y-2 min-w-0">
            <div className="h-1 bg-bkg-3 w-full chamfer">
              <div className={cn("h-full transition-all duration-500 chamfer", idx <= currentStep ? "bg-active" : "bg-transparent")} />
            </div>
            <div className={cn("hidden md:block font-display text-[10px] sm:text-xs uppercase tracking-wider truncate", idx === currentStep ? "text-active" : idx < currentStep ? "text-fgd-3" : "text-bkg-4")}>
              {step}
            </div>
          </div>
        ))}
      </div>

      <div className="bg-bkg-2 p-6 md:p-10 chamfer-lg border border-bkg-4 shadow-xl">
        <form onSubmit={handleSubmit(completeWalkthrough)} className="space-y-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.2 }}
            >
              {currentStep === 0 && <StepIdentity register={register} watch={watch} setValue={setValue} errors={errors} />}
              {currentStep === 1 && <StepSource watch={watch} setValue={setValue} errors={errors} />}
              {currentStep === 2 && <StepAccess data={formData} toggle={toggleListValue} setValue={setValue} errors={errors} />}
              {currentStep === 3 && <StepAssets data={formData} toggle={toggleListValue} register={register} errors={errors} />}
              {currentStep === 4 && <StepAdvanced register={register} errors={errors} />}
              {currentStep === 5 && <StepDynamics register={register} watch={watch} setValue={setValue} errors={errors} />}
              {currentStep === 6 && <StepReview data={formData} />}
            </motion.div>
          </AnimatePresence>
          <div className="flex justify-between items-center gap-3 pt-8 border-t border-bkg-3">
            <RaisedButton
              type="button"
              variant="secondary"
              onClick={() => setCurrentStep((step) => Math.max(step - 1, 0))}
              data-testid="button-back"
              disabled={currentStep === 0}
              className={currentStep === 0 ? "opacity-0 pointer-events-none" : ""}
            >
              Back
            </RaisedButton>
            {currentStep < STEPS.length - 1 ? (
              <RaisedButton type="button" data-testid="button-continue" onClick={validateStep}>Continue</RaisedButton>
            ) : (
              <RaisedButton type="submit" data-testid="button-complete-walkthrough">Complete walkthrough</RaisedButton>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

function InputField({ label, error, hint, ...props }: any) {
  const fieldId = props.id ?? `input-${String(label).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
  return (
    <div className="space-y-2">
      <label className="label block" htmlFor={fieldId}>{label}</label>
      <input
        id={fieldId}
        data-testid={props["data-testid"] ?? fieldId}
        className={cn("w-full bg-bkg-1 border border-bkg-4 chamfer px-4 py-3 text-fgd-1 focus:outline-none focus:border-active transition-colors", error && "border-danger")}
        {...props}
      />
      {hint && <p className="text-fgd-3 text-sm">{hint}</p>}
      {error && <p className="text-danger text-sm">{error.message}</p>}
    </div>
  );
}

function TextAreaField({ label, error, ...props }: any) {
  const fieldId = props.id ?? `textarea-${String(label).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
  return (
    <div className="space-y-2">
      <label className="label block" htmlFor={fieldId}>{label}</label>
      <textarea id={fieldId} data-testid={props["data-testid"] ?? fieldId} className={cn("w-full bg-bkg-1 border border-bkg-4 chamfer px-4 py-3 text-fgd-1 min-h-[120px] focus:outline-none focus:border-active transition-colors resize-y", error && "border-danger")} {...props} />
      {error && <p className="text-danger text-sm">{error.message}</p>}
    </div>
  );
}

function OptionCard({ selected, onClick, title, description }: { selected: boolean; onClick: () => void; title: string; description?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={selected} className={cn(
      "w-full text-left p-5 border chamfer transition-colors",
      selected ? "border-active bg-active/5" : "border-bkg-4 bg-bkg-1 hover:border-bkg-3",
    )} data-testid={`option-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`}>
      <span className="flex items-center justify-between gap-3">
        <span className="font-display text-fgd-1">{title}</span>
        <span className={cn("w-4 h-4 border flex-shrink-0", selected ? "border-active bg-active" : "border-bkg-4")} />
      </span>
      {description && <span className="block text-fgd-3 text-sm mt-2 leading-relaxed">{description}</span>}
    </button>
  );
}

function StepIdentity({ register, watch, setValue, errors }: any) {
  const method = watch("contactMethod");
  return (
    <section className="space-y-6">
      <div>
        <p className="label text-active mb-2">01 / Identity</p>
        <h2 className="font-display text-2xl text-fgd-1 mb-2">Where can we reach you?</h2>
        <p className="text-fgd-3 text-sm">Choose one contact channel and share the handle you use there.</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {(["telegram", "x"] as const).map((choice) => (
          <button key={choice} type="button" data-testid={`button-contact-${choice}`} onClick={() => setValue("contactMethod", choice, { shouldDirty: true, shouldValidate: true })} aria-pressed={method === choice} className={cn(
            "p-4 border chamfer font-display uppercase tracking-wider text-sm transition-colors",
            method === choice ? "border-active text-active bg-active/5" : "border-bkg-4 text-fgd-3 hover:border-bkg-3",
          )}>
            {choice === "telegram" ? "Telegram" : "X / Twitter"}
          </button>
        ))}
      </div>
      <input type="hidden" {...register("contactMethod")} />
      <InputField
        label={method === "telegram" ? "Telegram handle" : "X / Twitter handle"}
        placeholder="@yourhandle"
        autoComplete="off"
        {...register("contactHandle")}
        error={errors.contactHandle}
      />
    </section>
  );
}

function StepSource({ watch, setValue, errors }: any) {
  const source = watch("sourceOfFunds");
  const choose = (value: "deposits" | "token_launch") => {
    setValue("sourceOfFunds", value, { shouldDirty: true, shouldValidate: true });
  };
  return (
    <section className="space-y-6">
      <div>
        <p className="label text-active mb-2">02 / Vault funding</p>
        <h2 className="font-display text-2xl text-fgd-1 mb-2">How will the vault get its starting capital?</h2>
        <p className="text-fgd-3 text-sm">Choose the path that best describes your starting point.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <OptionCard selected={source === "deposits"} onClick={() => choose("deposits")} title="Deposits" description="You already have the capital and want to deposit it into a vault." />
        <OptionCard selected={source === "token_launch"} onClick={() => choose("token_launch")} title="Token launch" description="You want to raise capital. Continue on Ride’s launchpad." />
      </div>
      {errors.sourceOfFunds && <p className="text-danger text-sm">{errors.sourceOfFunds.message}</p>}
    </section>
  );
}

function StepAccess({ data, toggle, setValue, errors }: any) {
  const options = [
    ["public", "Public", "Anyone can access trading for the vault."],
    ["private_whitelisted", "Private Whitelisted", "Access is limited to a selected group."],
    ["gated", "Gated", "Access depends on an eligibility condition."],
    ["unknown", "I don't know", "Explore the options before deciding."],
  ];
  return (
    <section className="space-y-6">
      <div>
        <p className="label text-active mb-2">03 / Access rights</p>
        <h2 className="font-display text-2xl text-fgd-1 mb-2">Who gets to trade for the vault?</h2>
        <p className="text-fgd-3 text-sm">Select every approach you want to understand; these choices are only exploratory.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {options.map(([id, title, description]: string[]) => (
          <OptionCard key={id} selected={data.accessRights.includes(id)} onClick={() => toggle("accessRights", id)} title={title} description={description} />
        ))}
      </div>
      {errors.accessRights && <p className="text-danger text-sm">{errors.accessRights.message}</p>}
      {data.accessRights.includes("gated") && (
        <div className="border-l-2 border-active pl-4 py-1 text-sm text-fgd-3">
          A gate can use an NFT, staking program, Ride's internal trading score, or another on-chain indicator.
        </div>
      )}
      <label className="flex items-start gap-3 p-4 border border-bkg-4 bg-bkg-1 chamfer cursor-pointer">
        <input type="checkbox" data-testid="checkbox-tiered" checked={data.tiered} onChange={(event) => setValue("tiered", event.target.checked, { shouldDirty: true })} className="mt-1 accent-[hsl(var(--active))]" />
        <span>
          <span className="block font-display text-fgd-1">Tiered access</span>
          <span className="block text-sm text-fgd-3 mt-1">Each tier can have a different level of leverage available</span>
        </span>
      </label>
    </section>
  );
}

function StepAssets({ data, toggle, register, errors }: any) {
  const options = [
    ["blue_chip", "Blue chip crypto"],
    ["tokenized_equities", "Tokenized Equities"],
    ["ownership_coins", "Ownership Coins"],
    ["jupiter_strict", "Jupiter Strict List"],
    ["other", "Other / Custom Basket"],
    ["unknown", "I don't know"],
  ];
  return (
    <section className="space-y-6">
      <div>
        <p className="label text-active mb-2">04 / Assets</p>
        <h2 className="font-display text-2xl text-fgd-1 mb-2">What assets will be traded?</h2>
        <p className="text-fgd-3 text-sm">Pick any baskets you want to consider for this vault.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {options.map(([id, title]: string[]) => (
          <OptionCard key={id} selected={data.assetTypes.includes(id)} onClick={() => toggle("assetTypes", id)} title={title} />
        ))}
      </div>
      {errors.assetTypes && <p className="text-danger text-sm">{errors.assetTypes.message}</p>}
      {data.assetTypes.includes("other") && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
          <TextAreaField label="Describe your custom basket" placeholder="Share the assets or theme you have in mind." {...register("customBasket")} error={errors.customBasket} />
        </motion.div>
      )}
    </section>
  );
}

function StepAdvanced({ register, errors }: any) {
  return (
    <section className="space-y-6">
      <div>
        <p className="label text-active mb-2">05 / Advanced</p>
        <h2 className="font-display text-2xl text-fgd-1 mb-2">Set some guardrails</h2>
        <p className="text-fgd-3 text-sm">These controls help describe the operating boundaries you may want.</p>
      </div>
      <InputField label="Liquidity minimum" type="number" min="0" step="any" hint="Minimum liquidity threshold for the vault." {...register("liquidityMinimum", { valueAsNumber: true })} error={errors.liquidityMinimum} />
      <InputField label="Slippage maximum (%)" type="number" min="0" max="100" step="any" hint="Maximum slippage you would allow per trade, expressed as a percentage." {...register("slippageMaximum", { valueAsNumber: true })} error={errors.slippageMaximum} />
    </section>
  );
}

function StepDynamics({ register, watch, setValue, errors }: any) {
  const enabled = watch("automaticLiquidation");
  const multiplier = watch("liquidationMultiplier");
  return (
    <section className="space-y-6">
      <div>
        <p className="label text-active mb-2">06 / Trade dynamics</p>
        <h2 className="font-display text-2xl text-fgd-1 mb-2">Trade Dynamics</h2>
        <p className="text-fgd-3 text-sm">Explore the sizing and collateral controls for a vault.</p>
      </div>
      <InputField label="Maximum trade size (% of the treasury)" type="number" min="0.1" max="100" step="any" {...register("maximumTradeSize", { valueAsNumber: true })} error={errors.maximumTradeSize} />
      <InputField label="Minimum collateral amount" type="number" min="0" step="any" {...register("minimumCollateralAmount", { valueAsNumber: true })} error={errors.minimumCollateralAmount} />
      <div className="space-y-2">
        <label className="label block">Collateral type</label>
        <select data-testid="select-collateral-type" className="w-full bg-bkg-1 border border-bkg-4 chamfer px-4 py-3 text-fgd-1 focus:outline-none focus:border-active" {...register("collateralType")}>
          <option value="usdc">USDC</option>
          <option value="spl_token">SPL Token</option>
        </select>
      </div>
      <fieldset className="space-y-3">
        <legend className="label mb-3">Automatic liquidation</legend>
        <div className="grid grid-cols-2 gap-3">
          {[true, false].map((value) => (
            <button key={String(value)} type="button" aria-pressed={enabled === value} onClick={() => setValue("automaticLiquidation", value, { shouldDirty: true })} className={cn(
              "p-3 border chamfer font-display uppercase tracking-wider text-sm",
              enabled === value ? "border-active text-active bg-active/5" : "border-bkg-4 text-fgd-3 hover:border-bkg-3",
            )} data-testid={`button-liquidation-${value ? "yes" : "no"}`}>{value ? "Yes" : "No"}</button>
          ))}
        </div>
      </fieldset>
      {enabled && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="space-y-3 border border-bkg-4 bg-bkg-1 p-5 chamfer">
          <div className="flex justify-between items-center gap-4">
            <label htmlFor="liquidation-multiplier" className="label">Liquidation threshold</label>
            <span className="font-display text-active text-xl">{multiplier}x</span>
          </div>
          <input id="liquidation-multiplier" data-testid="slider-liquidation-multiplier" type="range" min="1" max="10" step="0.5" value={multiplier} onChange={(event) => setValue("liquidationMultiplier", Number(event.target.value), { shouldDirty: true })} className="w-full accent-[hsl(var(--active))]" />
          <div className="flex justify-between text-xs text-fgd-3 font-display"><span>1x</span><span>5x</span><span>10x</span></div>
          <p className="text-fgd-3 text-sm">Choose a threshold multiplier. The initial value is 1x.</p>
        </motion.div>
      )}
    </section>
  );
}

function StepReview({ data }: { data: FormData }) {
  const accessNames: Record<string, string> = { public: "Public", private_whitelisted: "Private Whitelisted", gated: "Gated", unknown: "I don't know" };
  const assetNames: Record<string, string> = {
    blue_chip: "Blue chip crypto",
    tokenized_equities: "Tokenized Equities",
    ownership_coins: "Ownership Coins",
    jupiter_strict: "Jupiter Strict List",
    other: "Other / Custom Basket",
    unknown: "I don't know",
  };
  return (
    <section className="space-y-6">
      <div>
        <p className="label text-active mb-2">07 / Review</p>
        <h2 className="font-display text-2xl text-fgd-1 mb-2">Your vault walkthrough</h2>
        <p className="text-fgd-3 text-sm">A recap of the choices you explored. Nothing is final or submitted.</p>
      </div>
      <div className="space-y-3">
        <ReviewSection title="Contact">
          <ReviewRow label={data.contactMethod === "telegram" ? "Telegram" : "X / Twitter"} value={data.contactHandle} />
        </ReviewSection>
        <ReviewSection title="Vault funding">
          <ReviewRow label="Path" value={data.sourceOfFunds === "deposits" ? "Deposits — capital already available" : "Token launch"} />
        </ReviewSection>
        <ReviewSection title="Access rights">
          <ReviewRow label="Who can trade" value={data.accessRights.map((item) => accessNames[item]).join(", ")} />
          <ReviewRow label="Tiered" value={data.tiered ? "Yes — each tier can have different leverage" : "No"} />
        </ReviewSection>
        <ReviewSection title="Assets">
          <ReviewRow label="Trade universe" value={data.assetTypes.map((item) => assetNames[item]).join(", ")} />
          {data.assetTypes.includes("other") && <ReviewRow label="Custom basket" value={data.customBasket} />}
        </ReviewSection>
        <ReviewSection title="Advanced">
          <ReviewRow label="Liquidity minimum" value={String(data.liquidityMinimum)} />
          <ReviewRow label="Slippage maximum" value={`${data.slippageMaximum}%`} />
        </ReviewSection>
        <ReviewSection title="Trade dynamics">
          <ReviewRow label="Maximum trade size" value={`${data.maximumTradeSize}% of treasury`} />
          <ReviewRow label="Minimum collateral" value={`${data.minimumCollateralAmount} ${data.collateralType === "usdc" ? "USDC" : "SPL Token"}`} />
          <ReviewRow label="Automatic liquidation" value={data.automaticLiquidation ? `Yes — ${data.liquidationMultiplier}x` : "No"} />
        </ReviewSection>
      </div>
    </section>
  );
}

function ReviewSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border border-bkg-4 bg-bkg-1 p-4 chamfer space-y-3">
      <h3 className="label text-fgd-3 border-b-2 border-bkg-3 pb-2 inline-block">{title}</h3>
      <div className="space-y-2 pt-1">{children}</div>
    </div>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div className="flex justify-between items-start gap-4">
      <span className="text-sm text-fgd-3">{label}</span>
      <span className="text-sm text-fgd-1 font-medium text-right">{value}</span>
    </div>
  );
}
