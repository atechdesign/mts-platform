"use client";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Dialog,
  DialogContent,
  TextField,
  InputAdornment,
  Chip,
  Box,
  Button,
} from "@mui/material";
import { SearchRounded } from "@mui/icons-material";

interface SearchDialogProps {
  open: boolean;
  onClose: () => void;
}

const quickSearchTags = [
  { label: "ກ່ຽວກັບບໍລິສັດ", key: "about", sectionId: "about" },
  { label: "ບໍລິການທັງໝົດ", key: "services", sectionId: "services" },
  { label: "ການແຈ້ງການ", key: "news", sectionId: "news" },
];

// Map search keywords to section IDs
const searchKeywordMap: Record<string, string> = {
  // About section keywords
  ກ່ຽວກັບ: "about",
  ກ່ຽວກັບບໍລິສັດ: "about",
  ກ່ຽວກັບພວກເຮົາ: "about",
  about: "about",
  // Services section keywords
  ບໍລິການ: "services",
  ບໍລິການທັງໝົດ: "services",
  services: "services",
  // News section keywords
  ການແຈ້ງການ: "news",
  ຂ່າວສານ: "news",
  news: "news",
};

export default function SearchDialog({
  open,
  onClose,
}: Readonly<SearchDialogProps>) {
  const { t } = useTranslation();
  const [searchValue, setSearchValue] = useState("");

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
      return true;
    }
    return false;
  };

  const findSectionFromSearch = (searchText: string): string | null => {
    const normalizedSearch = searchText.trim().toLowerCase();

    // Check exact match first
    for (const [keyword, sectionId] of Object.entries(searchKeywordMap)) {
      if (keyword.toLowerCase() === normalizedSearch) {
        return sectionId;
      }
    }

    // Check partial match
    for (const [keyword, sectionId] of Object.entries(searchKeywordMap)) {
      if (
        keyword.toLowerCase().includes(normalizedSearch) ||
        normalizedSearch.includes(keyword.toLowerCase())
      ) {
        return sectionId;
      }
    }

    return null;
  };

  const handleSearch = () => {
    if (searchValue.trim()) {
      const sectionId = findSectionFromSearch(searchValue);
      if (sectionId) {
        onClose();
        // Small delay to allow dialog to close before scrolling
        setTimeout(() => {
          scrollToSection(sectionId);
        }, 100);
      } else {
        // If no matching section found, just close the dialog
        console.log("No matching section for:", searchValue);
        onClose();
      }
    }
  };

  const handleTagClick = (tag: (typeof quickSearchTags)[0]) => {
    setSearchValue(tag.label);
    onClose();
    // Small delay to allow dialog to close before scrolling
    setTimeout(() => {
      scrollToSection(tag.sectionId);
    }, 100);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            borderRadius: "16px",
            boxShadow: "0px 4px 20px rgba(0, 0, 0, 0.15)",
            p: 2,
          },
        },
      }}
      data-testid="search-dialog"
    >
      <DialogContent className="!p-4">
        {/* Search Input with Button */}
        <Box className="flex items-center gap-2">
          <TextField
            fullWidth
            placeholder={t("ຄົ້ນຫາ")}
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            onKeyPress={handleKeyPress}
            size="small"
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRounded className="!text-[#9E9E9E]" />
                  </InputAdornment>
                ),
                sx: {
                  borderRadius: "12px",
                  backgroundColor: "#F8FAFF",
                  "& fieldset": {
                    borderColor: "#DEDDFF",
                  },
                  "&:hover fieldset": {
                    borderColor: "#4F46E5",
                  },
                  "&.Mui-focused fieldset": {
                    borderColor: "#4F46E5",
                  },
                },
              },
            }}
            data-testid="search-input"
          />
          <Button
            variant="contained"
            className="!bg-[#4F46E5] !text-white !rounded-xl !px-6 !normal-case !min-w-[100px]"
            onClick={handleSearch}
            data-testid="search-submit-button"
          >
            {t("ຄົ້ນຫາ")}
          </Button>
        </Box>

        {/* Quick Search Tags */}
        <Box className="flex flex-wrap gap-2 mt-4">
          {quickSearchTags.map((tag) => (
            <Chip
              key={tag.key}
              label={tag.label}
              variant="outlined"
              onClick={() => handleTagClick(tag)}
              sx={{
                borderColor: "#DEDDFF",
                color: "#616161",
                borderRadius: "20px",
                "&:hover": {
                  backgroundColor: "#F8FAFF",
                  borderColor: "#4F46E5",
                  color: "#4F46E5",
                },
              }}
              data-testid={`search-tag-${tag.key}`}
            />
          ))}
        </Box>
      </DialogContent>
    </Dialog>
  );
}
