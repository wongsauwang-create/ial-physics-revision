/* The spring model lives in the shared simulations. This keeps the old name working. */
const HookesSim = {
  mount(host) {
    return Sims.mount(host, "hooke", "1.27");
  },
};
