import { PassportsView } from "./_components/PassportsView";
import type { NextPage } from "next";
import { getMetadata } from "~~/utils/scaffold-eth/getMetadata";

export const metadata = getMetadata({
  title: "Passports",
  description: "Robot and agent travel documents bound to an accountable human or organization owner.",
});

const Passports: NextPage = () => {
  return <PassportsView />;
};

export default Passports;
