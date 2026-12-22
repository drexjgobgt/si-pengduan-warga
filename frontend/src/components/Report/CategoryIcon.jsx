import React from "react";
import {
  AlertTriangle, BookOpen, Droplets, HeartPulse, MoreHorizontal, Shield, Trash2, Waves, Zap, Hourglass,
} from "lucide-react";

const ICONS = {
  sampah: Trash2,
  jalan_rusak: AlertTriangle,
  banjir: Waves,
  listrik: Zap,
  air_bersih: Droplets,
  keamanan: Shield,
  kesehatan: HeartPulse,
  pendidikan: BookOpen,
  lainnya: MoreHorizontal,
};

export const CategoryIcon = ({ name, size = 22 }) => {
  const Icon = ICONS[name] || Hourglass;
  return <Icon size={size} strokeWidth={2.2} aria-hidden="true" />;
};

export default CategoryIcon;
