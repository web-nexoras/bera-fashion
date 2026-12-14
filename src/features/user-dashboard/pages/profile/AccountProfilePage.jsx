"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { toast } from "sonner";
import {
  changePassword,
  getProfile,
  removeAvatar,
  updateProfile,
  uploadAvatar,
} from "@/api/account.js";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/feedback";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { PageHeading } from "@/components/ui/section-heading";
import { UserAvatar } from "@/components/shared/user-avatar";
import { useAuth } from "@/features/auth/context/AuthContext.jsx";
import { cn, formatDate } from "@/lib/utils";
import { bangladeshPhone, sanitizePhoneInput } from "@/lib/validation";

const ALLOWED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const PASSWORD_SPECIAL_RE = /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/;

function validatePasswordStrength(password) {
  if (!password || password.length < 8) return "Must be at least 8 characters.";
  if (!/[A-Z]/.test(password)) return "Include at least one uppercase letter.";
  if (!/[a-z]/.test(password)) return "Include at least one lowercase letter.";
  if (!/[0-9]/.test(password)) return "Include at least one number.";
  if (!PASSWORD_SPECIAL_RE.test(password)) return "Include at least one special character.";
  return null;
}

async function renderCroppedAvatarBlob(imageSrc, zoom = 1) {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => {
      const size = 400;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas unavailable"));
        return;
      }
      const minSide = Math.min(img.width, img.height);
      const cropSide = minSide / zoom;
      const sx = (img.width - cropSide) / 2;
      const sy = (img.height - cropSide) / 2;
      ctx.drawImage(img, sx, sy, cropSide, cropSide, 0, 0, size, size);
      canvas.toBlob(
        (blob) => {
          if (!blob) reject(new Error("Failed to encode image"));
          else resolve(blob);
        },
        "image/webp",
        0.9,
      );
    };
    img.onerror = () => reject(new Error("Could not load selected image"));
    img.src = imageSrc;
  });
}

export default function AccountProfilePage() {
  const pathname = usePathname();
  const { user, setUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");
  const [profileErrors, setProfileErrors] = useState({});

  const [dragOver, setDragOver] = useState(false);
  const [cropFile, setCropFile] = useState(null);
  const [cropPreview, setCropPreview] = useState("");
  const [cropZoom, setCropZoom] = useState(1);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [removingAvatar, setRemovingAvatar] = useState(false);

  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [savingPassword, setSavingPassword] = useState(false);
  const [showPass, setShowPass] = useState({ current: false, next: false, confirm: false });

  const fileInputRef = useRef(null);

  useEffect(() => {
    let active = true;
    getProfile()
      .then((res) => {
        if (!active || !res?.data) return;
        setProfile(res.data);
        setName(res.data.name ?? "");
        setPhone(res.data.phone ?? "");
        setBio(res.data.bio ?? "");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (cropPreview) URL.revokeObjectURL(cropPreview);
    };
  }, [cropPreview]);

  const handleFilePick = (fileList) => {
    const file = fileList?.[0];
    if (!file) return;
    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      toast.error("Only JPG, PNG, and WebP images are allowed.");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error("Avatar image must be 2 MB or smaller.");
      return;
    }
    if (cropPreview) URL.revokeObjectURL(cropPreview);
    setCropFile(file);
    setCropPreview(URL.createObjectURL(file));
    setCropZoom(1);
  };

  const closeCropModal = () => {
    if (uploadingAvatar) return;
    if (cropPreview) URL.revokeObjectURL(cropPreview);
    setCropFile(null);
    setCropPreview("");
    setCropZoom(1);
  };

  const handleConfirmAvatarUpload = async () => {
    if (!cropFile || !cropPreview || uploadingAvatar) return;
    setUploadingAvatar(true);
    setUploadProgress(5);

    try {
      let fileToSend = cropFile;
      try {
        const blob = await renderCroppedAvatarBlob(cropPreview, cropZoom);
        if (blob.size <= MAX_AVATAR_BYTES) {
          fileToSend = new File([blob], "avatar.webp", { type: "image/webp" });
        }
      } catch {
        fileToSend = cropFile;
      }

      const res = await uploadAvatar(fileToSend, setUploadProgress);
      if (!res?.success || !res.data) {
        throw new Error(res?.message || "Avatar upload failed");
      }
      setProfile(res.data);
      setUser((current) => (current ? { ...current, ...res.data } : res.data));
      toast.success("Profile photo updated");
      closeCropModal();
    } catch (error) {
      toast.error(error?.message || "Could not upload avatar");
    } finally {
      setUploadingAvatar(false);
      setUploadProgress(0);
    }
  };

  const handleRemoveAvatar = async () => {
    if (removingAvatar) return;
    setRemovingAvatar(true);
    try {
      const res = await removeAvatar();
      if (!res?.success || !res.data) {
        throw new Error(res?.message || "Could not remove photo");
      }
      setProfile(res.data);
      setUser((current) => (current ? { ...current, ...res.data, avatar: null } : res.data));
      toast.success("Profile photo removed");
    } catch (error) {
      toast.error(error?.message || "Could not remove photo");
    } finally {
      setRemovingAvatar(false);
    }
  };

  const handleSaveProfile = async (event) => {
    event.preventDefault();
    if (saving) return;
    const errors = {};
    const trimmedName = name.trim();
    const cleanedPhone = phone.trim() ? sanitizePhoneInput(phone) : "";
    const trimmedBio = bio.trim();

    if (trimmedName.length < 2) {
      errors.name = "Please enter your full name (at least 2 characters).";
    }
    if (cleanedPhone && !bangladeshPhone.safeParse(cleanedPhone).success) {
      errors.phone = "Use a valid Bangladeshi number, e.g. 01712345678.";
    }
    if (trimmedBio.length > 500) {
      errors.bio = "Bio must be 500 characters or fewer.";
    }

    if (Object.keys(errors).length > 0) {
      setProfileErrors(errors);
      toast.error(Object.values(errors)[0]);
      return;
    }

    setSaving(true);
    setProfileErrors({});
    try {
      const res = await updateProfile({
        name: trimmedName,
        phone: cleanedPhone || null,
        bio: trimmedBio,
      });
      if (!res?.success || !res.data) {
        throw new Error(res?.message || "Couldn't save your profile.");
      }
      setProfile(res.data);
      setUser((current) => (current ? { ...current, ...res.data } : res.data));
      toast.success("Profile updated");
    } catch (error) {
      toast.error(error?.message || "Couldn't save your profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (event) => {
    event.preventDefault();
    if (savingPassword) return;
    const errs = {};
    if (!passwords.currentPassword) {
      errs.currentPassword = "Enter your current password.";
    }
    const policyMsg = validatePasswordStrength(passwords.newPassword);
    if (policyMsg) {
      errs.newPassword = policyMsg;
    }
    if (passwords.newPassword && passwords.newPassword === passwords.currentPassword) {
      errs.newPassword = "New password must be different from current password.";
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      errs.confirmPassword = "Passwords do not match.";
    }
    if (Object.keys(errs).length > 0) {
      setPasswordErrors(errs);
      toast.error(Object.values(errs)[0]);
      return;
    }

    setSavingPassword(true);
    setPasswordErrors({});
    try {
      const res = await changePassword({
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
        confirmPassword: passwords.confirmPassword,
      });
      if (!res?.success) {
        throw new Error(res?.message || "Couldn't update password.");
      }
      toast.success("Password changed successfully");
      setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (error) {
      toast.error(error?.message || "Couldn't update password.");
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    );
  }

  const displayName = name || profile?.name || user?.name || "Member";
  const displayAvatar = profile?.avatar ?? user?.avatar;
  const displayEmail = profile?.email ?? user?.email ?? "";

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="My account"
        title="Profile & security"
        description="Manage your photo, personal details, bio, and password."
      />

      <Card>
        <CardBody className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <UserAvatar src={displayAvatar} name={displayName} size="lg" online />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl font-bold text-ink-900 dark:text-white">
                  {displayName}
                </h2>
                <Badge tone="gold">
                  {pathname.startsWith("/dashboard/") || user?.role === "admin" || profile?.role === "admin"
                    ? "Admin"
                    : "Customer"}
                </Badge>
              </div>
              <p className="mt-0.5 text-sm text-ink-500">{displayEmail}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {profile?.isEmailVerified && (
                  <Badge tone="success">
                    <CheckCircle2 className="size-3" /> Verified email
                  </Badge>
                )}
                <span className="text-xs text-ink-400">
                  Joined {formatDate(profile?.createdAt ?? user?.createdAt)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                handleFilePick(e.target.files);
                e.target.value = "";
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Camera className="size-4" /> {displayAvatar ? "Change photo" : "Upload photo"}
            </Button>
            {displayAvatar && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                loading={removingAvatar}
                onClick={handleRemoveAvatar}
                className="text-red-600 hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 className="size-4" /> Remove
              </Button>
            )}
          </div>
        </CardBody>

        <div className="border-t border-ink-100 px-6 py-4 dark:border-ink-800">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleFilePick(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={cn(
              "flex cursor-pointer items-center justify-center gap-3 rounded-xl border border-dashed px-4 py-3 text-xs transition-colors",
              dragOver
                ? "border-brand-600 bg-brand-50 text-brand-800 dark:bg-brand-950/30"
                : "border-ink-200 text-ink-500 hover:border-brand-400 dark:border-ink-700",
            )}
          >
            <UploadCloud className="size-4 shrink-0 text-brand-700" />
            <span>
              Drag and drop a square or portrait photo here, or click to select (JPG, PNG, WebP — max 2 MB)
            </span>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Personal details" description="Shown across your dashboard and orders" />
        <CardBody>
          <form onSubmit={handleSaveProfile} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" required error={profileErrors.name}>
                <Input
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setProfileErrors((prev) => ({ ...prev, name: undefined }));
                  }}
                  required
                  placeholder="Your full name"
                />
              </Field>
              <Field label="Email address" hint="Email cannot be changed directly">
                <Input value={displayEmail} disabled />
              </Field>
              <Field
                label="Phone number"
                error={profileErrors.phone}
                hint="Bangladeshi mobile format (017XXXXXXXX)"
                className="sm:col-span-2"
              >
                <Input
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(sanitizePhoneInput(e.target.value));
                    setProfileErrors((prev) => ({ ...prev, phone: undefined }));
                  }}
                  placeholder="01712345678"
                />
              </Field>
              <Field
                label="Bio"
                hint={`${bio.length}/500 characters`}
                error={profileErrors.bio}
                className="sm:col-span-2"
              >
                <Textarea
                  maxLength={500}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Tell us about your winter style preferences or delivery notes…"
                />
              </Field>
            </div>
            <div className="flex justify-end">
              <Button type="submit" loading={saving} disabled={saving}>
                Save changes
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Change password"
          description={
            profile?.authProvider === "google"
              ? "Accounts created via Google sign-in can set or update passwords via Forgot Password if no local password exists."
              : "Use a strong password with uppercase, lowercase, number, and symbol."
          }
        />
        <CardBody>
          <form onSubmit={handleChangePassword} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                { key: "currentPassword", flag: "current", label: "Current password" },
                { key: "newPassword", flag: "next", label: "New password" },
                { key: "confirmPassword", flag: "confirm", label: "Confirm new password" },
              ].map((item) => (
                <Field
                  key={item.key}
                  label={item.label}
                  required
                  error={passwordErrors[item.key]}
                >
                  <div className="relative">
                    <Input
                      type={showPass[item.flag] ? "text" : "password"}
                      value={passwords[item.key]}
                      onChange={(e) => {
                        setPasswords((prev) => ({ ...prev, [item.key]: e.target.value }));
                        setPasswordErrors((prev) => ({ ...prev, [item.key]: undefined }));
                      }}
                      placeholder="••••••••"
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowPass((prev) => ({ ...prev, [item.flag]: !prev[item.flag] }))
                      }
                      aria-label={showPass[item.flag] ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-700"
                    >
                      {showPass[item.flag] ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </Field>
              ))}
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="outline" loading={savingPassword} disabled={savingPassword}>
                <KeyRound className="size-4" /> Update password
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      <Modal
        open={Boolean(cropFile)}
        onClose={closeCropModal}
        title="Crop & upload profile photo"
        description="Adjust zoom and preview how your circular avatar will look."
        size="sm"
      >
        <div className="space-y-5">
          <div className="flex flex-col items-center justify-center rounded-2xl bg-ink-50 p-6 dark:bg-ink-800/50">
            <div className="size-44 overflow-hidden rounded-full ring-4 ring-[#800000] shadow-[0_0_20px_rgba(201,162,75,0.45)]">
              {cropPreview && (
                // eslint-disable-next-line @next/next/no-img-element -- local crop preview
                <img
                  src={cropPreview}
                  alt="Avatar crop preview"
                  style={{ transform: `scale(${cropZoom})` }}
                  className="h-full w-full object-cover transition-transform duration-150"
                />
              )}
            </div>
            <label className="mt-5 flex w-full max-w-xs items-center gap-3 text-xs font-semibold text-ink-600 dark:text-ink-300">
              <span>Zoom</span>
              <input
                type="range"
                min="1"
                max="2.4"
                step="0.05"
                value={cropZoom}
                onChange={(e) => setCropZoom(Number(e.target.value))}
                className="flex-1 accent-brand-700"
              />
              <span>{cropZoom.toFixed(1)}x</span>
            </label>
          </div>

          {uploadingAvatar && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-ink-600 dark:text-ink-300">
                <span>Uploading photo…</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800">
                <div
                  className="h-full bg-gradient-to-r from-[#800000] to-[#C9A24B] transition-all duration-150"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploadingAvatar}
              onClick={closeCropModal}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              loading={uploadingAvatar}
              disabled={uploadingAvatar}
              onClick={handleConfirmAvatarUpload}
            >
              Upload photo
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
