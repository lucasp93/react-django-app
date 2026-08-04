import { useFormStatus } from "react-dom";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";

interface SubmitButtonProps {
    action: 'create' | 'edit';
}

function SubmitButton({ action }: SubmitButtonProps) {
    const { pending } = useFormStatus();

    return (
        <Stack direction="row" spacing={2} sx={{ justifyContent: "center", alignItems: "center", width: "100%" }}>
            {action === 'create' ?
                <Button type="submit" variant="contained" disabled={pending}>
                    {pending ? "Adding..." : "Add"}
                </Button>
                : action === 'edit' ?
                    <Button type='submit' variant="contained" disabled={pending}>
                        {pending ? "Updating..." : "Update"}
                    </Button>
                    :
                    <Button type='submit' variant="contained" disabled={pending}>
                        {pending ? "Deleting..." : "Delete"}
                    </Button>
            }
            <Button type="reset" variant="contained" disabled={pending} sx={{ backgroundColor: "grey" }}>
                {"Reset"}
            </Button>
        </Stack>
    )
}

export default SubmitButton;