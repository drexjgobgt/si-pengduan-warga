import React, { useState } from "react";
import { Input } from "../Common/Input";
import { Button } from "../Common/Button";

export const RegisterForm = ({ onSubmit, loading }) => {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    nik: "",
    password: "",
    confirmPassword: "",
  });

  const [errors, setErrors] = useState({});

  const validateForm = () => {
    const newErrors = {};

    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = "Kata sandi tidak sama";
    }

    if (formData.password.length < 6) {
      newErrors.password = "Kata sandi minimal 6 karakter";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validateForm()) {
      const { confirmPassword, ...submitData } = formData;
      onSubmit(submitData);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input
        label="Nama lengkap"
        value={formData.name}
        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
        autoComplete="name"
        required
      />

      <Input
        label="Email"
        type="email"
        value={formData.email}
        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
        autoComplete="email"
        required
      />

      <Input
        label="Nomor telepon (opsional)"
        value={formData.phone}
        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
        autoComplete="tel"
      />

      <Input
        label="NIK (opsional)"
        value={formData.nik}
        onChange={(e) => setFormData({ ...formData, nik: e.target.value })}
        placeholder="16 digit NIK"
        maxLength="16"
      />

      <Input
        label="Kata sandi"
        type="password"
        value={formData.password}
        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
        placeholder="Minimal 6 karakter"
        required
        error={errors.password}
      />

      <Input
        label="Ulangi kata sandi"
        type="password"
        value={formData.confirmPassword}
        onChange={(e) =>
          setFormData({ ...formData, confirmPassword: e.target.value })
        }
        autoComplete="new-password"
        required
        error={errors.confirmPassword}
      />

      <Button
        type="submit"
        disabled={loading}
        variant="primary"
        className="w-full"
      >
        {loading ? "Memproses..." : "Buat akun"}
      </Button>
    </form>
  );
};
