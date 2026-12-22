// Satu-satunya sumber target SLA (jam) per prioritas.
const SLA_HOURS = { darurat: 24, tinggi: 48, normal: 72, rendah: 120 };

module.exports = { SLA_HOURS, PRIORITIES: Object.keys(SLA_HOURS) };
