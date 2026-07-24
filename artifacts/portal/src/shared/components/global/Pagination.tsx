"use client";
import {
  Button,
  Menu,
  MenuItem,
  Pagination,
  PaginationProps as MuiPaginationProps,
} from "@mui/material";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import { useState, useMemo } from "react";

interface PaginationProps {
  // Core pagination props
  totalItems: number;
  currentPage?: number;
  itemsPerPage?: number;
  onPageChange: (page: number) => void;
  onItemsPerPageChange?: (itemsPerPage: number) => void;

  // Customization props
  rowsPerPageOptions?: number[];
  showRowsPerPage?: boolean;

  // MUI Pagination props
  variant?: MuiPaginationProps["variant"];
  color?: MuiPaginationProps["color"];
  shape?: MuiPaginationProps["shape"];
  size?: MuiPaginationProps["size"];
  disabled?: boolean;
  showFirstButton?: boolean;
  showLastButton?: boolean;
  hideNextButton?: boolean;
  hidePrevButton?: boolean;
}

export default function PaginationComponent({
  totalItems,
  currentPage = 1,
  itemsPerPage = 10,
  onPageChange,
  onItemsPerPageChange,
  rowsPerPageOptions = [10, 20, 30, 50],
  showRowsPerPage = true,
  variant = "outlined",
  color = "primary",
  shape = "rounded",
  size = "medium",
  disabled = false,
  showFirstButton = false,
  showLastButton = false,
  hideNextButton = false,
  hidePrevButton = false,
}: Readonly<PaginationProps>) {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);

  // Calculate pagination values
  const totalPages = useMemo(
    () => Math.ceil(totalItems / itemsPerPage),
    [totalItems, itemsPerPage],
  );

  const handleMenuClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleItemsPerPageChange = (newItemsPerPage: number) => {
    if (onItemsPerPageChange) {
      onItemsPerPageChange(newItemsPerPage);
    }
    handleMenuClose();
  };

  const handlePageChange = (_: React.ChangeEvent<unknown>, page: number) => {
    onPageChange(page);
  };

  return (
    <div
      className="flex justify-between items-start sm:items-center gap-4 py-3"
      data-testid="pagination-container"
    >
      {/* Left side - Rows per page selector and info */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-4">
        {showRowsPerPage && (
          <div className="flex items-center gap-2">
            <Button
              variant="outlined"
              size="small"
              onClick={handleMenuClick}
              endIcon={<KeyboardArrowDownIcon />}
              disabled={disabled}
              className="!rounded-md !py-1 !px-3 !text-sm !bg-white !border-gray-300 !text-primary hover:!border-gray-400 hover:!bg-gray-50 !min-w-[80px]"
              data-testid="pagination-rows-per-page-button"
            >
              {itemsPerPage} ແຖວ
            </Button>
            <Menu
              id="pagination-menu"
              anchorEl={anchorEl}
              open={open}
              onClose={handleMenuClose}
              anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
              transformOrigin={{ vertical: "top", horizontal: "left" }}
              PaperProps={{
                className: "!min-w-[100px] !mt-1",
              }}
            >
              {rowsPerPageOptions.map((option) => (
                <MenuItem
                  key={option}
                  onClick={() => handleItemsPerPageChange(option)}
                  selected={option === itemsPerPage}
                  className="!text-sm !py-2"
                >
                  {option} ແຖວ
                </MenuItem>
              ))}
            </Menu>
            <span className="text-sm text-gray-600 whitespace-nowrap">
              ຕໍ່ໜ້າ
            </span>
          </div>
        )}
        {totalItems === 0 && (
          <div className="text-sm text-gray-500">ບໍ່ມີຂໍ້ມູນ</div>
        )}
      </div>

      {/* Right side - Pagination */}
      <Pagination
        count={totalPages}
        page={currentPage}
        onChange={handlePageChange}
        variant={variant}
        color={color}
        shape={shape}
        size={size}
        disabled={disabled}
        showFirstButton={showFirstButton}
        showLastButton={showLastButton}
        hideNextButton={hideNextButton}
        hidePrevButton={hidePrevButton}
        data-testid="pagination-nav"
        sx={{
          "& .MuiPaginationItem-root": {
            "&.Mui-selected": {
              backgroundColor: "primary.main",
              color: "white",
              "&:hover": {
                backgroundColor: "primary.dark",
              },
            },
          },
        }}
      />
    </div>
  );
}
