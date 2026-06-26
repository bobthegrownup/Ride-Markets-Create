import React, { useState, useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { motion, AnimatePresence } from "framer-motion";
import { RaisedButton } from "@/components/RaisedButton";
import { Icon } from "@/components/Icon";
import { cn } from "@/lib/utils";

// --- Schema ---
const formSchema = z.object({
  fundName: z.string().min(1, "Fund name is required"),
  telegram: z.string().min(1, "Telegram handle is required"),
  twitter: z.string().min(1, "Twitter handle is required"),
  
  treasuryType: z.enum(["token_launch", "fixed_treasury"]),
  raiseType: z.enum(["capped", "uncapped"]).optional(),
  tickerSymbol: z.string().optional(),
  tokenNotes: z.string().optional(),
  accessRights: z.enum(["public", "wallet_allowlist", "nft_holders"]).optional(),
  walletAddresses: z.string().optional(),
  nftCollection: z.string().optional(),

  treasurySize: z.number().min(5000).max(200000),

  assetTypes: z.array(z.string()).min(1, "Select at least one asset type"),
  customBasket: z.string().optional(),

  trustReason: z.string().min(10, "Please provide more details on why people should trust your fund"),
}).superRefine((data, ctx) => {
  if (data.treasuryType === "token_launch") {
    if (!data.raiseType) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["raiseType"], message: "Select a raise type" });
    }
    if (!data.tickerSymbol || data.tickerSymbol.trim().length === 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["tickerSymbol"], message: "Ticker symbol is required" });
    }
  }
  if (data.treasuryType === "fixed_treasury") {
    if (!data.accessRights) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["accessRights"], message: "Select access rights" });
    }
    if (data.accessRights === "wallet_allowlist" && (!data.walletAddresses || data.walletAddresses.trim().length === 0)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["walletAddresses"], message: "Provide at least one wallet address" });
    }
    if (data.accessRights === "nft_holders" && (!data.nftCollection || data.nftCollection.trim().length === 0)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["nftCollection"], message: "Provide a collection name or mint address" });
    }
  }
  if (data.assetTypes.includes("other") && (!data.customBasket || data.customBasket.trim().length === 0)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["customBasket"], message: "Describe your custom basket" });
  }
});

type FormData = z.infer<typeof formSchema>;

const STORAGE_KEY = "ride_fund_application";

const defaultValues: Partial<FormData> = {
  treasurySize: 50000,
  assetTypes: [],
};

const STEPS = ["Identity", "Setup", "Size", "Assets", "Trust", "Review"];

export function FundApplication() {
  const [currentStep, setCurrentStep] = useState(0);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: (() => {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        try {
          return { ...defaultValues, ...JSON.parse(saved) };
        } catch (e) {
          return defaultValues;
        }
      }
      return defaultValues;
    })(),
  });

  const { watch, handleSubmit, control, formState: { errors }, trigger } = form;
  const formData = watch();

  useEffect(() => {
    const subscription = watch((value) => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    });
    return () => subscription.unsubscribe();
  }, [watch]);

  const handleNext = async () => {
    let fieldsToValidate: (keyof FormData)[] = [];
    if (currentStep === 0) fieldsToValidate = ["fundName", "telegram", "twitter"];
    else if (currentStep === 1) {
      const treasuryType = form.getValues("treasuryType");
      fieldsToValidate = ["treasuryType"];
      if (treasuryType === "token_launch") fieldsToValidate.push("raiseType", "tickerSymbol");
      else if (treasuryType === "fixed_treasury") fieldsToValidate.push("accessRights", "walletAddresses", "nftCollection");
    }
    else if (currentStep === 2) fieldsToValidate = ["treasurySize"];
    else if (currentStep === 3) fieldsToValidate = ["assetTypes", "customBasket"];
    else if (currentStep === 4) fieldsToValidate = ["trustReason"];

    const isStepValid = await trigger(fieldsToValidate);
    if (isStepValid) {
      setCurrentStep((prev) => Math.min(prev + 1, STEPS.length - 1));
    }
  };

  const handleBack = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 0));
  };

  const onSubmit = (data: FormData) => {
    console.log("Submitting:", data);
    localStorage.removeItem(STORAGE_KEY);
    setIsSubmitted(true);
  };

  if (isSubmitted) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-bkg-2 p-8 chamfer-lg border border-bkg-4 text-center space-y-6"
      >
        <div className="w-16 h-16 bg-bkg-3 rounded-full flex items-center justify-center mx-auto mb-4">
          <Icon name="CheckCircle" className="w-8 h-8 text-success" />
        </div>
        <h2 className="font-display text-3xl font-bold text-fgd-1">Application Submitted</h2>
        <p className="text-fgd-2 max-w-md mx-auto">
          Ride will review your fund and contact you through the handles provided.
        </p>
        <div className="pt-8">
          <RaisedButton onClick={() => { setIsSubmitted(false); setCurrentStep(0); form.reset(defaultValues); }}>
            Back to Ride
          </RaisedButton>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Progress */}
      <div className="flex items-center justify-between gap-2 mb-8">
        {STEPS.map((step, idx) => (
          <div key={step} className="flex-1 space-y-2">
            <div className="h-1 bg-bkg-3 w-full chamfer">
              <div 
                className={cn(
                  "h-full transition-all duration-500 chamfer", 
                  idx <= currentStep ? "bg-active" : "bg-transparent"
                )}
              />
            </div>
            <div className={cn(
              "font-display text-xs uppercase tracking-widest",
              idx === currentStep ? "text-active" : idx < currentStep ? "text-fgd-3" : "text-bkg-4"
            )}>
              {step}
            </div>
          </div>
        ))}
      </div>

      <div className="bg-bkg-2 p-6 md:p-10 chamfer-lg border border-bkg-4 shadow-xl">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              {currentStep === 0 && <StepIdentity form={form} />}
              {currentStep === 1 && <StepTreasurySetup form={form} />}
              {currentStep === 2 && <StepTreasurySize form={form} />}
              {currentStep === 3 && <StepAssetTypes form={form} />}
              {currentStep === 4 && <StepTrust form={form} />}
              {currentStep === 5 && <StepReview data={formData} />}
            </motion.div>
          </AnimatePresence>

          <div className="flex justify-between items-center pt-8 border-t border-bkg-3">
            <RaisedButton
              type="button"
              variant="secondary"
              onClick={handleBack}
              disabled={currentStep === 0}
              className={currentStep === 0 ? "opacity-0 pointer-events-none" : ""}
            >
              Back
            </RaisedButton>

            {currentStep < STEPS.length - 1 ? (
              <RaisedButton type="button" onClick={handleNext}>
                Continue
              </RaisedButton>
            ) : (
              <RaisedButton type="submit">
                Submit Fund Application
              </RaisedButton>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

// --- Steps Components ---

function InputField({ label, error, ...props }: any) {
  return (
    <div className="space-y-2">
      <label className="label block">{label}</label>
      <input 
        className={cn(
          "w-full bg-bkg-1 border border-bkg-4 chamfer px-4 py-3 text-fgd-1 focus:outline-none focus:border-active transition-colors",
          error && "border-danger"
        )}
        {...props}
      />
      {error && <p className="text-danger text-sm mt-1">{error.message}</p>}
    </div>
  );
}

function TextAreaField({ label, error, ...props }: any) {
  return (
    <div className="space-y-2">
      <label className="label block">{label}</label>
      <textarea 
        className={cn(
          "w-full bg-bkg-1 border border-bkg-4 chamfer px-4 py-3 text-fgd-1 min-h-[120px] focus:outline-none focus:border-active transition-colors resize-none",
          error && "border-danger"
        )}
        {...props}
      />
      {error && <p className="text-danger text-sm mt-1">{error.message}</p>}
    </div>
  );
}

function StepIdentity({ form }: { form: any }) {
  const { register, formState: { errors } } = form;
  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl text-fgd-1 mb-2">Fund Identity</h2>
        <p className="text-fgd-3 text-sm">These handles help Ride and future riders contact your fund.</p>
      </div>
      <InputField label="Fund Name" placeholder="e.g. Alpha Sigma Capital" {...register("fundName")} error={errors.fundName} />
      <InputField label="Telegram Handle" placeholder="@handle" {...register("telegram")} error={errors.telegram} />
      <InputField label="X / Twitter Handle" placeholder="@handle" {...register("twitter")} error={errors.twitter} />
    </div>
  );
}

function StepTreasurySetup({ form }: { form: any }) {
  const { watch, setValue, register } = form;
  const treasuryType = watch("treasuryType");
  const accessRights = watch("accessRights");

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl text-fgd-1 mb-2">How will your treasury be created?</h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div 
          onClick={() => {
            setValue("treasuryType", "token_launch");
            setValue("accessRights", undefined);
            setValue("walletAddresses", "");
            setValue("nftCollection", "");
          }}
          className={cn(
            "p-6 border chamfer cursor-pointer transition-all",
            treasuryType === "token_launch" ? "border-active bg-bkg-3" : "border-bkg-4 bg-bkg-1 hover:border-bkg-3"
          )}
        >
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-display text-lg text-fgd-1">Token Launch</h3>
            <span className="bg-active/20 text-active text-xs px-2 py-1 uppercase tracking-wider font-display font-semibold">Recommended</span>
          </div>
          <p className="text-fgd-3 text-sm">Launch a capped or uncapped token raise that is redeemable for the equivalent treasury value. In most cases, this token is used for the bond.</p>
        </div>

        <div 
          onClick={() => {
            setValue("treasuryType", "fixed_treasury");
            setValue("raiseType", undefined);
            setValue("tickerSymbol", "");
            setValue("tokenNotes", "");
          }}
          className={cn(
            "p-6 border chamfer cursor-pointer transition-all",
            treasuryType === "fixed_treasury" ? "border-active bg-bkg-3" : "border-bkg-4 bg-bkg-1 hover:border-bkg-3"
          )}
        >
          <h3 className="font-display text-lg text-fgd-1 mb-2">Fixed Treasury</h3>
          <p className="text-fgd-3 text-sm">Deposit a fixed amount that becomes the starting treasury value. Access rights can be assigned to addresses, NFT holders, or opened to the public.</p>
        </div>
      </div>

      {treasuryType === "token_launch" && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="space-y-4 pt-4 border-t border-bkg-3">
          <div className="space-y-2">
            <label className="label block">Raise Type</label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 text-fgd-2 cursor-pointer">
                <input type="radio" value="capped" {...register("raiseType")} className="accent-active bg-bkg-1 border-bkg-4" />
                Capped
              </label>
              <label className="flex items-center gap-2 text-fgd-2 cursor-pointer">
                <input type="radio" value="uncapped" {...register("raiseType")} className="accent-active bg-bkg-1 border-bkg-4" />
                Uncapped
              </label>
            </div>
          </div>
          <InputField label="Desired Ticker Symbol" placeholder="$TICKER" {...register("tickerSymbol")} />
          <TextAreaField label="Optional Notes" placeholder="Any additional context about the token launch" {...register("tokenNotes")} />
        </motion.div>
      )}

      {treasuryType === "fixed_treasury" && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="space-y-4 pt-4 border-t border-bkg-3">
          <div className="space-y-2">
            <label className="label block">Access Rights</label>
            <select 
              className="w-full bg-bkg-1 border border-bkg-4 chamfer px-4 py-3 text-fgd-1 focus:outline-none focus:border-active appearance-none"
              {...register("accessRights", {
                onChange: () => {
                  setValue("walletAddresses", "");
                  setValue("nftCollection", "");
                },
              })}
            >
              <option value="">Select access rights...</option>
              <option value="public">Public</option>
              <option value="wallet_allowlist">Wallet Allowlist</option>
              <option value="nft_holders">NFT Holders</option>
            </select>
          </div>
          
          {accessRights === "wallet_allowlist" && (
            <TextAreaField label="Wallet Addresses" placeholder="0x..., 0x..." {...register("walletAddresses")} />
          )}
          {accessRights === "nft_holders" && (
            <InputField label="Collection Name or Mint Address" placeholder="e.g. Mad Lads or 0x..." {...register("nftCollection")} />
          )}
        </motion.div>
      )}
    </div>
  );
}

function StepTreasurySize({ form }: { form: any }) {
  const { watch, setValue } = form;
  const size = watch("treasurySize");

  const getLabel = (val: number) => {
    if (val < 20000) return "Experimental Fund";
    if (val < 50000) return "Small Fund";
    if (val < 100000) return "Growing Fund";
    if (val < 200000) return "Established Fund";
    return "Institutional Fund";
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl text-fgd-1 mb-2">Target Treasury Size</h2>
        <p className="text-fgd-3 text-sm">Select your initial funding goal.</p>
      </div>

      <div className="text-center py-8">
        <div className="font-display text-active text-6xl font-bold tracking-tighter mb-2">
          ${size >= 200000 ? "200k+" : size.toLocaleString()}
        </div>
        <div className="label text-fgd-2">{getLabel(size)}</div>
      </div>

      <div className="relative pt-4 pb-8">
        <input 
          type="range" 
          min={5000} 
          max={200000} 
          step={5000}
          value={size}
          onChange={(e) => setValue("treasurySize", parseInt(e.target.value))}
          className="w-full h-2 bg-bkg-3 rounded-none appearance-none cursor-pointer accent-active outline-none focus:outline-none"
          style={{
            background: `linear-gradient(to right, var(--color-active) ${((size - 5000) / 195000) * 100}%, var(--color-bkg-3) ${((size - 5000) / 195000) * 100}%)`
          }}
        />
        {/* Custom styling for the slider thumb is tricky across browsers, utilizing generic styling for now or we could build a custom track */}
        <div className="flex justify-between mt-4 text-xs font-display text-fgd-4">
          <span>$5k</span>
          <span>$100k</span>
          <span>$200k+</span>
        </div>
      </div>
    </div>
  );
}

function StepAssetTypes({ form }: { form: any }) {
  const { watch, setValue, formState: { errors } } = form;
  const assetTypes = watch("assetTypes") || [];
  
  const options = [
    { id: "top10", label: "Top 10 Crypto" },
    { id: "tokenized_equities", label: "Tokenized Equities" },
    { id: "ownership_coins", label: "Ownership Coins" },
    { id: "jupiter_strict", label: "Jupiter Strict List", recommended: true },
    { id: "other", label: "Other / Custom Basket" }
  ];

  const toggleOption = (id: string) => {
    if (assetTypes.includes(id)) {
      setValue("assetTypes", assetTypes.filter((a: string) => a !== id));
    } else {
      setValue("assetTypes", [...assetTypes, id]);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl text-fgd-1 mb-2">What assets will this fund trade?</h2>
        {errors.assetTypes && <p className="text-danger text-sm">{errors.assetTypes.message}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {options.map(opt => (
          <div 
            key={opt.id}
            onClick={() => toggleOption(opt.id)}
            className={cn(
              "p-4 border chamfer cursor-pointer flex items-center justify-between transition-colors",
              assetTypes.includes(opt.id) ? "border-active bg-active/5 text-active" : "border-bkg-4 bg-bkg-1 hover:border-bkg-3 text-fgd-2"
            )}
          >
            <span className="font-display font-medium tracking-wide">{opt.label}</span>
            {opt.recommended && <span className="text-[10px] bg-active/20 text-active px-2 py-0.5 uppercase tracking-widest font-display">Recommended</span>}
          </div>
        ))}
      </div>

      {assetTypes.includes("other") && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="pt-4">
          <TextAreaField 
            label="Describe your custom basket" 
            placeholder="AI tokens, gaming, DePIN, meme coins, RWA, or your own curated basket."
            {...form.register("customBasket")}
          />
        </motion.div>
      )}
    </div>
  );
}

function StepTrust({ form }: { form: any }) {
  const { register, formState: { errors } } = form;
  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl text-fgd-1 mb-2">Why should people trust your fund?</h2>
        <p className="text-fgd-3 text-sm">Tell riders about your experience, community, investing philosophy, or why your fund deserves access to Ride capital.</p>
      </div>

      <TextAreaField 
        placeholder="Example: We manage an active Solana community, have a track record of trading liquid assets, and want to create a transparent public fund around high-conviction calls."
        {...register("trustReason")}
        error={errors.trustReason}
      />
    </div>
  );
}

function StepReview({ data }: { data: FormData }) {
  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl text-fgd-1 mb-2">Review Application</h2>
        <p className="text-fgd-3 text-sm">Ensure all details are correct before submitting to Ride Markets.</p>
      </div>

      <div className="space-y-4">
        <ReviewSection title="Identity">
          <ReviewRow label="Fund Name" value={data.fundName} />
          <ReviewRow label="Telegram" value={data.telegram} />
          <ReviewRow label="X / Twitter" value={data.twitter} />
        </ReviewSection>

        <ReviewSection title="Treasury">
          <ReviewRow label="Type" value={data.treasuryType === 'token_launch' ? 'Token Launch' : 'Fixed Treasury'} />
          {data.treasuryType === 'token_launch' ? (
            <>
              <ReviewRow label="Raise" value={data.raiseType} />
              <ReviewRow label="Ticker" value={data.tickerSymbol || 'None'} />
            </>
          ) : (
            <>
              <ReviewRow label="Access" value={data.accessRights?.replace('_', ' ')} />
            </>
          )}
          <ReviewRow label="Target Size" value={`$${data.treasurySize.toLocaleString()}`} />
        </ReviewSection>

        <ReviewSection title="Trading">
          <ReviewRow label="Asset Types" value={data.assetTypes.join(', ').replace(/_/g, ' ')} />
          {data.assetTypes.includes('other') && (
            <ReviewRow label="Custom Basket" value={data.customBasket} />
          )}
        </ReviewSection>

        <ReviewSection title="Trust">
          <p className="text-sm text-fgd-2 whitespace-pre-wrap">{data.trustReason}</p>
        </ReviewSection>
      </div>
    </div>
  );
}

function ReviewSection({ title, children }: { title: string, children: React.ReactNode }) {
  return (
    <div className="border border-bkg-4 bg-bkg-1 p-4 chamfer space-y-3">
      <h3 className="label text-fgd-3 border-b-2 border-bkg-3 pb-2 inline-block">{title}</h3>
      <div className="space-y-2 pt-2">
        {children}
      </div>
    </div>
  );
}

function ReviewRow({ label, value }: { label: string, value: any }) {
  if (!value) return null;
  return (
    <div className="flex justify-between items-start gap-4">
      <span className="text-sm text-fgd-3">{label}</span>
      <span className="text-sm text-fgd-1 font-medium text-right capitalize">{value}</span>
    </div>
  );
}
