import { LockIcon, PhoneIcon } from "../../components/Icons";

/** Navy header with logo and church name, used on sign in and sign up. */
export function PublicHeader({ subtitle }: { subtitle: string }) {
  return (
    <header className="public-head">
      <img className="logo-circle" src="/logo.jpg" alt="House of Power Ministry International logo" width={60} height={60} />
      <h1>House of Power Ministry International</h1>
      <p>{subtitle}</p>
    </header>
  );
}

/** 4-digit PIN input that keeps digits only. */
export function PinField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange(v: string): void }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="input-icon"><LockIcon size={20} />
      <input id={id} type="password" inputMode="numeric" autoComplete="current-password" placeholder="••••"
        value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 4))} required />
      </div>
    </div>
  );
}

export function PhoneField({ value, onChange }: { value: string; onChange(v: string): void }) {
  return (
    <div className="field">
      <label htmlFor="phone">Phone number</label>
      <div className="input-icon"><PhoneIcon size={20} />
      <input id="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="024 000 0000"
        value={value} onChange={(e) => onChange(e.target.value)} required />
      </div>
    </div>
  );
}
