import { FaImage, FaUpload } from "react-icons/fa";
import { readImageFile } from "./shopOwnerUtils";

export const ShopOwnerProfile = ({ profileDraft, setProfileDraft, onProfileSave }) => {
    const handleImageChange = (e) => {
        readImageFile(e.target.files?.[0], (image) => {
            setProfileDraft({ ...profileDraft, image });
        });
    };

    return (
        <section className="ownerPanel">
            <div className="ownerPanelHeader">
                <span>Customer listing</span>
                <h2>Shop Profile</h2>
            </div>
            <form className="ownerFormGrid" onSubmit={onProfileSave}>
                <label>
                    Shop name
                    <input value={profileDraft.name} onChange={(e) => setProfileDraft({ ...profileDraft, name: e.target.value })} />
                </label>
                <label>
                    Owner name
                    <input value={profileDraft.owner} onChange={(e) => setProfileDraft({ ...profileDraft, owner: e.target.value })} />
                </label>
                <label>
                    Phone
                    <input value={profileDraft.phone} onChange={(e) => setProfileDraft({ ...profileDraft, phone: e.target.value })} />
                </label>
                <label>
                    Address
                    <input value={profileDraft.address} onChange={(e) => setProfileDraft({ ...profileDraft, address: e.target.value })} />
                </label>
                <label className="ownerFilePicker wideField">
                    <FaUpload />
                    <span>Choose shop photo</span>
                    <input type="file" accept="image/*" onChange={handleImageChange} />
                </label>
                <label className="wideField">
                    About shop
                    <textarea value={profileDraft.about} onChange={(e) => setProfileDraft({ ...profileDraft, about: e.target.value })} />
                </label>
                <div className="ownerImagePreview">
                    {profileDraft.image ? <img src={profileDraft.image} alt="" /> : <FaImage />}
                    <span>This photo appears on the public listing.</span>
                </div>
                <button className="ownerPrimaryBtn" type="submit">Save Profile</button>
            </form>
        </section>
    );
};
