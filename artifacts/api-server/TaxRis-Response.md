1. inquireTinTaxInfo2  (ReqTinInfo) — lookup company by TIN
    Response: 
    {
        "Result": {
            "CD": "000",
            "MSG": "Success",
            "CNT": "1"
        },
        "TinInfo": [
            {
                "ORG_CD": "10900",
                "TIN": "220375239000",
                "CO_NM": "ບໍລິສັດ ຜະລິດຢາສູບ ຈຳກັດຜູ້ດຽວ",
                "TEL_NO": "088210437",
                "ETPS_FORM_KIND_TP_NM": "[05]ບໍລິສັດຈຳກັດຜູ້ດຽວ",
                "ERC_NO": "000009",
                "ERC_ISSU_DD": "09/09/2023",
                "BUSN_TP_NM": "ຜະລິດ",
                "MAIN_BUSN_SECT_TP_NM": "ກະສິກຳ, ປ່າໄມ້ແລະການປະມົງ",
                "MAIN_LSIC_CD": "ການປູກກາເຟ",
                "ADDR_CD": "0205062",
                "BASIC_ADDR_NM": "ໂນນສະຫວ່າງ, ບຸນເຫນືອ, ຜົ້ງສາລີ",
                "OPR_ST_DD": "20240926",
                "BUSN_OPR_STAT_TP": "01",
                "FILING_YN": "Y",
                "PAY_YN": "Y"
            }
        ]
    }


2. inquireMiningBarcdInfo  (ReqTaxBill) — lookup tax bill by BARCD
    Response:
    {
        "Result": {
            "CD": "000",
            "MSG": "Success",
            "CNT": "1"
        },
        "TaxBill": {
            "BARCD": "N261090000241",
            "TIN": "185589021900",
            "TAXR_FUL_NM": "ບໍລິສັດ ບຸນລ້ຳ ຂົນສົ່ງຈຳກັດຜູ້ດຽວ",
            "ORG_CD": "1090000",
            "CONF_DD": "20260612",
            "CUR_CD": "USD",
            "CUR_PAY_AMT": "30000000",
            "PAY_AMT": "644490000000",
            "CUR_EX_RATE": "21483",
            "AccAmt": [
                {
                    "ACC_CD": "81600000",
                    "ACC_CD_NM": "ຄ່າ​ຊັບພະຍາກອນ​ທໍາມະຊາດ",
                    "ORG_CD": "1090000",
                    "PAY_AMT": "644490000000",
                    "CUR_PAY_AMT": "30000000"
                }
            ]
        },
        "MineExport": {
            "EXP_DOC_NO": "20260602",
            "EXP_DOC_DD": "20260606",
            "MIN_SAL_NO": "2",
            "MIN_YEAR": "2026",
            "MIN_SAL_TP": "01",
            "MIN_EXP_NAT_TP": "JP",
            "MIN_EXP_BORDER": "0.00",
            "MIN_TRSPORT_TP": "02",
            "MIN_TRAIN_ST": "02",
            "CACUL_DOC_NO": "1234",
            "CACUL_DOC_DD": "20260606",
            "MineExportDtl": {
                "MIN_KIND_TP": "02",
                "MIN_WEIG_AMT": "50",
                "MIN_UNIT": "01 ",
                "MIN_WEIG_OUNCES": "0",
                "MIN_QLT_RATE": "80",
                "MIN_HMD_RATE": "0",
                "MIN_UNIT_PRICE": "5000000",
                "MIN_SALE_AMT": "250000000",
                "MIN_CACUL_RATE": "12",
                "MIN_PAY_AMT": "30000000"
            }
        }
    }