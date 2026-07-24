// Coming Soon Component
import { Box, Chip, Typography } from "@mui/material";
import ConstructionIcon from "@mui/icons-material/Construction";

export default function ComingSoon({ title }: { readonly title: string }) {
  return (
    <Box
      className="flex flex-col items-center justify-center py-20"
      data-testid="coming-soon-container"
    >
      <Box className="w-32 h-32 bg-[#F3F4F6] rounded-full flex items-center justify-center mb-6">
        <ConstructionIcon sx={{ fontSize: 64, color: "#9CA3AF" }} />
      </Box>
      <Typography variant="h5" className="font-bold text-[#374151] mb-2">
        {title}
      </Typography>
      <Typography className="text-[#6B7280] text-center max-w-md">
        ກຳລັງພັດທະນາ... ຈະມາເຮັດໃຫ້ສຳເລັດໃນໄວໆນີ້
      </Typography>
      <Chip
        label="Coming Soon"
        className="mt-4 bg-[#EEF2FF] text-[#4F46E5] font-medium"
      />
    </Box>
  );
}
