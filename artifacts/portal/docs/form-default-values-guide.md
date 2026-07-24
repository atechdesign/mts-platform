# การเซ็ตค่าเริ่มต้นใน React Hook Form

## 📋 **วิธีการต่างๆ ในการเซ็ตค่าเริ่มต้น**

### **1. เซ็ตค่าเริ่มต้นตอน Initialize Form (แนะนำ)**

```tsx
const { control, handleSubmit } = useForm<FormData>({
  resolver: yupResolver(schema),
  defaultValues: {
    text: "ค่าเริ่มต้น",
    autocomplete: null,
    select: null,
    date: "",
  },
});
```

### **2. เซ็ตค่าเริ่มต้นด้วย useEffect + reset()**

```tsx
useEffect(() => {
  // เซ็ตค่าทั้งหมดพร้อมกัน
  reset({
    text: "Hello World",
    autocomplete: items[2],
    select: items[1],
    date: "2024-01-15",
  });
}, [reset, items]);
```

### **3. เซ็ตค่าเริ่มต้นด้วy setValue() ทีละ field**

```tsx
useEffect(() => {
  setValue("text", "Default Text");
  setValue("autocomplete", items[0]);
  setValue("select", items[0]);
  setValue("date", new Date().toISOString().split("T")[0]);
}, [setValue, items]);
```

### **4. เซ็ตค่าพร้อม Validation**

```tsx
// เซ็ตค่าพร้อม trigger validation
setValue("text", "Validated Default", {
  shouldValidate: true,
  shouldTouch: true,
  shouldDirty: true,
});
```

### **5. เซ็ตค่าจาก API หรือ External Data**

```tsx
useEffect(() => {
  const fetchUserData = async () => {
    try {
      const userData = await api.get("/user/profile");

      // เซ็ตค่าจาก API response
      reset({
        text: userData.name,
        autocomplete: userData.department,
        select: userData.role,
        date: userData.birthDate,
      });
    } catch (error) {
      console.error("Error fetching user data:", error);
    }
  };

  fetchUserData();
}, [reset]);
```

### **6. เซ็ตค่าแบบ Conditional**

```tsx
useEffect(() => {
  if (isEditMode && editData) {
    // โหมดแก้ไข - ใช้ข้อมูลที่มีอยู่
    reset(editData);
  } else {
    // โหมดสร้างใหม่ - ใช้ค่าเริ่มต้น
    reset({
      text: "",
      autocomplete: null,
      select: defaultDepartment,
      date: "",
    });
  }
}, [isEditMode, editData, reset]);
```

## 🛠️ **การใช้งานแบบอื่นๆ**

### **ดูค่าปัจจุบันของ Form**

```tsx
// ดูค่าทั้งหมด
const allValues = getValues();
console.log("All form values:", allValues);

// ดูค่า field เดียว
const textValue = getValues("text");
console.log("Text value:", textValue);

// ดูค่าหลาย fields
const specificValues = getValues(["text", "date"]);
console.log("Specific values:", specificValues);
```

### **Watch ค่าใน Form**

```tsx
// Watch ทุก field
const watchedValues = watch();

// Watch field เดียว
const textValue = watch("text");

// Watch หลาย fields
const [textValue, dateValue] = watch(["text", "date"]);
```

### **เซ็ตค่าแบบ Dynamic**

```tsx
const handleSelectChange = (value: any) => {
  setValue("select", value);

  // เซ็ตค่า field อื่นตาม selection
  if (value?.id === 1) {
    setValue("text", "Auto filled for option 1");
  } else if (value?.id === 2) {
    setValue("text", "Auto filled for option 2");
  }
};
```

### **Reset Form แบบต่างๆ**

```tsx
// Reset เป็นค่าว่าง
reset();

// Reset เป็นค่าเริ่มต้นใหม่
reset({
  text: "New default",
  autocomplete: null,
  select: null,
  date: "",
});

// Reset เฉพาะบาง fields
setValue("text", "");
setValue("date", "");
```

## ⚡ **Best Practices**

### **1. ใช้ defaultValues เมื่อไหร่**

- เมื่อค่าเริ่มต้นเป็นค่าคงที่
- เมื่อไม่ต้องรอข้อมูลจาก API
- เมื่อต้องการ performance ที่ดี

### **2. ใช้ reset() เมื่อไหร่**

- เมื่อรอข้อมูลจาก API
- เมื่อค่าเริ่มต้นเป็นค่าที่เปลี่ยนแปลงได้
- เมื่อต้องการ reset form หลังจาก submit

### **3. ใช้ setValue() เมื่อไหร่**

- เมื่อต้องการเปลี่ยนค่า field เดียว
- เมื่อต้องการ dynamic value setting
- เมื่อต้องการควบคุม validation

### **4. การจัดการ Dependencies**

```tsx
useEffect(() => {
  reset(initialValues);
}, [reset, initialValues]); // ระวังให้ initialValues stable
```

### **5. การป้องกัน Infinite Loop**

```tsx
// ✅ ถูกต้อง - ใช้ useMemo สำหรับ complex objects
const defaultValues = useMemo(
  () => ({
    text: userData?.name || "",
    autocomplete: userData?.department || null,
  }),
  [userData]
);

useEffect(() => {
  reset(defaultValues);
}, [reset, defaultValues]);

// ❌ ผิด - สร้าง object ใหม่ทุกครั้ง
useEffect(() => {
  reset({
    text: userData?.name || "",
    autocomplete: userData?.department || null,
  });
}, [reset, userData]); // userData เปลี่ยนทุกครั้ง render
```

## 📝 **ตัวอย่างการใช้งานจริง**

```tsx
const EditUserForm = ({ userId }: { userId: string }) => {
  const [loading, setLoading] = useState(true);
  const { control, reset, setValue, getValues } = useForm<UserFormData>();

  // โหลดข้อมูลผู้ใช้
  useEffect(() => {
    const loadUserData = async () => {
      try {
        setLoading(true);
        const userData = await fetchUser(userId);

        // เซ็ตค่าจากข้อมูลที่โหลดมา
        reset({
          name: userData.name,
          email: userData.email,
          department: userData.department,
          birthDate: userData.birthDate,
        });

      } catch (error) {
        console.error('Error loading user data:', error);
      } finally {
        setLoading(false);
      }
    };

    if (userId) {
      loadUserData();
    }
  }, [userId, reset]);

  return (
    <form>
      {loading ? (
        <div>Loading...</div>
      ) : (
        // Form fields here
      )}
    </form>
  );
};
```

นี่คือวิธีการต่างๆ ในการเซ็ตค่าเริ่มต้นให้กับ form ใน React Hook Form ครับ! 🚀
