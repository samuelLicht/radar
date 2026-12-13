// Datos públicos de configuración (no hay secretos aquí).
export const CONFIG = {
  owner: "samuelLicht",
  dataRepo: "radar-datos",
  workflow: "collect.yml",
  dataBranch: "data",
  stateBranch: "state",
  iterations: 600000,
  userName: "Samuel",
  userInitials: "SD",
};

export const repoFull = () => `${CONFIG.owner}/${CONFIG.dataRepo}`;
